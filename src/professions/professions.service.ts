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

@Injectable()
export class ProfessionsService {
  private readonly logger = new Logger(ProfessionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Automatically seed initial curated standard professions if table is empty
   */
  async seedInitialIfNeeded() {
    const count = await this.prisma.profession.count();
    if (count > 0) return;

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

  /**
   * Public: Retrieve all APPROVED professions grouped or flat
   */
  async getApprovedProfessions() {
    await this.seedInitialIfNeeded();
    const professions = await this.prisma.profession.findMany({
      where: { status: 'APPROVED' },
      orderBy: [{ category: 'asc' }, { title: 'asc' }],
    });
    return professions;
  }

  /**
   * Authenticated user: Submit a custom profession during onboarding or profile editing.
   * If it already exists and is APPROVED, it returns it.
   * If not, it creates a PENDING profession waiting for Super Admin approval.
   */
  async submitCustomProfession(title: string, category?: string, userId?: string) {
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

  /**
   * Super Admin: List all professions with optional status filter
   */
  async getAllProfessionsForAdmin(status?: 'APPROVED' | 'PENDING' | 'REJECTED') {
    await this.seedInitialIfNeeded();
    const where: any = {};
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

  /**
   * Super Admin: Add a profession directly (approved by default)
   */
  async createProfessionByAdmin(title: string, category: string) {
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

  /**
   * Super Admin: Approve a custom/pending profession (with optional category assign/reclassify)
   */
  async approveProfession(id: string, category?: string) {
    const profession = await this.prisma.profession.findUnique({ where: { id } });
    if (!profession) throw new NotFoundException('Profession not found');

    return this.prisma.profession.update({
      where: { id },
      data: {
        status: 'APPROVED',
        ...(category ? { category: category.trim() } : {}),
      },
    });
  }

  /**
   * Super Admin: Reject a pending profession
   */
  async rejectProfession(id: string) {
    const profession = await this.prisma.profession.findUnique({ where: { id } });
    if (!profession) throw new NotFoundException('Profession not found');

    return this.prisma.profession.update({
      where: { id },
      data: { status: 'REJECTED' },
    });
  }

  /**
   * Super Admin: Update a profession's title or category
   */
  async updateProfession(id: string, title?: string, category?: string) {
    const profession = await this.prisma.profession.findUnique({ where: { id } });
    if (!profession) throw new NotFoundException('Profession not found');

    return this.prisma.profession.update({
      where: { id },
      data: {
        ...(title ? { title: title.trim() } : {}),
        ...(category ? { category: category.trim() } : {}),
      },
    });
  }

  /**
   * Super Admin: Delete a profession
   */
  async deleteProfession(id: string) {
    const profession = await this.prisma.profession.findUnique({ where: { id } });
    if (!profession) throw new NotFoundException('Profession not found');

    return this.prisma.profession.delete({ where: { id } });
  }
}
