var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ProfessionsService_1;
import { Injectable, Logger, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
export const SEED_PROFESSION_GROUPS = [
    {
        category: 'Technology & Engineering',
        roles: [
            'Software Engineer / Tech Lead',
            'Engineering Manager / CTO',
            'Product Manager',
            'Data Scientist / AI Engineer',
            'Cybersecurity & Network Engineer',
            'UI/UX & Product Designer',
            'DevOps & Cloud Architect',
            'IT Support & Systems Administrator',
        ],
    },
    {
        category: 'Banking, Finance & Accounting',
        roles: [
            'Commercial / Retail Banker',
            'Credit, Risk & Loan Officer',
            'Investment Analyst / Portfolio Manager',
            'Chartered Accountant (CA / ACCA / CMA)',
            'Tax & Audit Consultant',
            'Treasury & Foreign Exchange (FX) Specialist',
            'Fintech & Digital Payments Specialist',
        ],
    },
    {
        category: 'RMG, Manufacturing & Supply Chain',
        roles: [
            'Garments (RMG) Merchandiser',
            'Textile Sourcing & Production Manager',
            'Supply Chain & Logistics Specialist',
            'Factory Operations & Plant Manager',
            'Quality Assurance & Compliance Auditor',
            'Import / Export Operations Manager',
        ],
    },
    {
        category: 'Government, Civil Service & NGO',
        roles: [
            'Civil Service (BCS) Officer / Bureaucrat',
            'Public Policy & Governance Researcher',
            'Development & NGO Program Specialist',
            'Urban Planner & Public Infrastructure',
            'Diplomat & Foreign Service Officer',
        ],
    },
    {
        category: 'Business, Trade & Entrepreneurship',
        roles: [
            'Startup Founder & Executive',
            'Small & Medium Business (SME) Owner',
            'Commercial Importer & Exporter',
            'E-commerce & Retail Merchant',
            'Sales & Business Development Lead',
        ],
    },
    {
        category: 'Healthcare & Life Sciences',
        roles: [
            'Physician / Medical Specialist',
            'Pharmaceutical Scientist / Regulatory',
            'Public Health Specialist / Epidemiologist',
            'Hospital & Healthcare Administrator',
        ],
    },
    {
        category: 'Corporate, Consulting & Legal',
        roles: [
            'Corporate Lawyer & Legal Counsel',
            'Human Resources (HR) & Talent Lead',
            'Management Consultant / Strategist',
            'Marketing & Brand Communications Manager',
            'PR & Media Relations Specialist',
        ],
    },
    {
        category: 'Media, Journalism & Sports',
        roles: [
            'Journalist / Senior News Editor',
            'Sports Analyst & Correspondent',
            'Financial & Political Columnist',
            'Independent Content Creator / Media Producer',
        ],
    },
    {
        category: 'Academia & Students',
        roles: [
            'University Professor / Researcher',
            'Educator / Academic Administrator',
            'University Student / Job Seeker',
        ],
    },
];
let ProfessionsService = ProfessionsService_1 = class ProfessionsService {
    prisma;
    logger = new Logger(ProfessionsService_1.name);
    constructor(prisma) {
        this.prisma = prisma;
    }
    async seedInitialIfNeeded() {
        const count = await this.prisma.profession.count();
        if (count > 0)
            return;
        this.logger.log('Seeding initial curated professions...');
        for (const group of SEED_PROFESSION_GROUPS) {
            for (const role of group.roles) {
                await this.prisma.profession.upsert({
                    where: { title: role },
                    update: {},
                    create: {
                        title: role,
                        category: group.category,
                        status: 'APPROVED',
                    },
                });
            }
        }
        this.logger.log('Initial professions successfully seeded.');
    }
    async getApprovedProfessions() {
        await this.seedInitialIfNeeded();
        const professions = await this.prisma.profession.findMany({
            where: { status: 'APPROVED' },
            orderBy: [{ category: 'asc' }, { title: 'asc' }],
        });
        return professions;
    }
    async submitCustomProfession(title, category, userId) {
        const cleanTitle = title.trim();
        if (!cleanTitle) {
            throw new ConflictException('Profession title cannot be empty.');
        }
        const existing = await this.prisma.profession.findFirst({
            where: {
                title: { equals: cleanTitle, mode: 'insensitive' },
            },
        });
        if (existing) {
            return existing;
        }
        return this.prisma.profession.create({
            data: {
                title: cleanTitle,
                category: category?.trim() || 'General / Other',
                status: 'PENDING',
                submittedBy: userId,
            },
        });
    }
    async getAllProfessionsForAdmin(status) {
        await this.seedInitialIfNeeded();
        const where = {};
        if (status) {
            where.status = status;
        }
        const professions = await this.prisma.profession.findMany({
            where,
            orderBy: [{ createdAt: 'desc' }],
        });
        const pendingCount = await this.prisma.profession.count({ where: { status: 'PENDING' } });
        const approvedCount = await this.prisma.profession.count({ where: { status: 'APPROVED' } });
        const rejectedCount = await this.prisma.profession.count({ where: { status: 'REJECTED' } });
        return {
            professions,
            counts: {
                pending: pendingCount,
                approved: approvedCount,
                rejected: rejectedCount,
                total: pendingCount + approvedCount + rejectedCount,
            },
        };
    }
    async createProfessionByAdmin(title, category) {
        const cleanTitle = title.trim();
        const cleanCategory = category.trim() || 'General / Other';
        const existing = await this.prisma.profession.findFirst({
            where: {
                title: { equals: cleanTitle, mode: 'insensitive' },
            },
        });
        if (existing) {
            if (existing.status !== 'APPROVED') {
                return this.prisma.profession.update({
                    where: { id: existing.id },
                    data: { status: 'APPROVED', category: cleanCategory },
                });
            }
            throw new ConflictException(`Profession "${cleanTitle}" already exists.`);
        }
        return this.prisma.profession.create({
            data: {
                title: cleanTitle,
                category: cleanCategory,
                status: 'APPROVED',
            },
        });
    }
    async approveProfession(id, category) {
        const profession = await this.prisma.profession.findUnique({ where: { id } });
        if (!profession)
            throw new NotFoundException('Profession not found');
        return this.prisma.profession.update({
            where: { id },
            data: {
                status: 'APPROVED',
                ...(category ? { category: category.trim() } : {}),
            },
        });
    }
    async rejectProfession(id) {
        const profession = await this.prisma.profession.findUnique({ where: { id } });
        if (!profession)
            throw new NotFoundException('Profession not found');
        return this.prisma.profession.update({
            where: { id },
            data: { status: 'REJECTED' },
        });
    }
    async updateProfession(id, title, category) {
        const profession = await this.prisma.profession.findUnique({ where: { id } });
        if (!profession)
            throw new NotFoundException('Profession not found');
        return this.prisma.profession.update({
            where: { id },
            data: {
                ...(title ? { title: title.trim() } : {}),
                ...(category ? { category: category.trim() } : {}),
            },
        });
    }
    async deleteProfession(id) {
        const profession = await this.prisma.profession.findUnique({ where: { id } });
        if (!profession)
            throw new NotFoundException('Profession not found');
        return this.prisma.profession.delete({ where: { id } });
    }
};
ProfessionsService = ProfessionsService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], ProfessionsService);
export { ProfessionsService };
//# sourceMappingURL=professions.service.js.map