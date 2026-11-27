var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var PermissionsService_1;
import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException, } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';
export const SYSTEM_PERMISSIONS = [
    {
        key: 'manage_team',
        label: 'Manage Team & Roles',
        category: 'Administration',
        description: 'Create custom roles, invite team members, assign roles, and grant permissions.',
    },
    {
        key: 'manage_professions',
        label: 'Approve & Manage Professions',
        category: 'Taxonomy',
        description: 'Review custom user professions, accept submissions into catalog, and create new roles.',
    },
    {
        key: 'manage_sources',
        label: 'Manage News Sources',
        category: 'Content',
        description: 'Add, modify, and monitor RSS publishers and news scrapers.',
    },
    {
        key: 'trigger_crawl',
        label: 'Trigger Content Ingestion',
        category: 'Content',
        description: 'Initiate manual ingestion, backfills, and source synchronization.',
    },
    {
        key: 'manage_indicators',
        label: 'Manage Economic Indicators',
        category: 'Intelligence',
        description: 'Update BDT rates, inflation, forex reserves, and market metrics.',
    },
    {
        key: 'manage_interests',
        label: 'Manage Interest Sectors',
        category: 'Taxonomy',
        description: 'Configure interest channels, keywords, and routing rules.',
    },
    {
        key: 'manage_ai',
        label: 'AI & Cost Analytics',
        category: 'AI Controls',
        description: 'Configure AI model pricing, spend alerts, cache tuning, and review token usage.',
    },
    {
        key: 'manage_users',
        label: 'Manage Public Members',
        category: 'Administration',
        description: 'View reader directories, suspend accounts, and view user metrics.',
    },
];
let PermissionsService = PermissionsService_1 = class PermissionsService {
    prisma;
    logger = new Logger(PermissionsService_1.name);
    constructor(prisma) {
        this.prisma = prisma;
    }
    async seedInitialIfNeeded() {
        const count = await this.prisma.customRole.count();
        if (count > 0)
            return;
        this.logger.log('Seeding initial custom roles...');
        const defaults = [
            {
                name: 'Administrator',
                slug: 'administrator',
                description: 'Operational manager with access to all content, taxonomy, and analytics.',
                permissions: [
                    'manage_professions',
                    'manage_sources',
                    'trigger_crawl',
                    'manage_indicators',
                    'manage_interests',
                    'manage_ai',
                    'manage_users',
                ],
                isSystem: true,
            },
            {
                name: 'Content Analyst / Editor',
                slug: 'content-analyst-editor',
                description: 'Focuses on news sources, crawler ingestion, and economic indicators.',
                permissions: [
                    'manage_professions',
                    'manage_sources',
                    'trigger_crawl',
                    'manage_indicators',
                ],
                isSystem: true,
            },
            {
                name: 'Taxonomy & Roles Reviewer',
                slug: 'taxonomy-roles-reviewer',
                description: 'Approves user-submitted custom professions and manages interest sectors.',
                permissions: ['manage_professions', 'manage_interests'],
                isSystem: false,
            },
        ];
        for (const def of defaults) {
            await this.prisma.customRole.upsert({
                where: { slug: def.slug },
                update: {},
                create: def,
            });
        }
        this.logger.log('Custom roles seeded successfully.');
    }
    async getAllCustomRoles() {
        await this.seedInitialIfNeeded();
        return this.prisma.customRole.findMany({
            include: {
                _count: {
                    select: { users: true },
                },
            },
            orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
        });
    }
    getAvailablePermissions() {
        return SYSTEM_PERMISSIONS;
    }
    async createCustomRole(data) {
        const cleanName = data.name.trim();
        if (!cleanName)
            throw new BadRequestException('Role name is required.');
        const slug = cleanName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)+/g, '');
        const existing = await this.prisma.customRole.findFirst({
            where: {
                OR: [
                    { name: { equals: cleanName, mode: 'insensitive' } },
                    { slug },
                ],
            },
        });
        if (existing) {
            throw new ConflictException(`Role with name "${cleanName}" already exists.`);
        }
        return this.prisma.customRole.create({
            data: {
                name: cleanName,
                slug,
                description: data.description?.trim() || null,
                permissions: data.permissions || [],
                isSystem: false,
            },
        });
    }
    async updateCustomRole(id, data) {
        const role = await this.prisma.customRole.findUnique({ where: { id } });
        if (!role)
            throw new NotFoundException('Role not found.');
        const updateData = {};
        if (data.name) {
            updateData.name = data.name.trim();
            updateData.slug = updateData.name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)+/g, '');
        }
        if (data.description !== undefined) {
            updateData.description = data.description.trim() || null;
        }
        if (data.permissions !== undefined) {
            updateData.permissions = data.permissions;
        }
        return this.prisma.customRole.update({
            where: { id },
            data: updateData,
        });
    }
    async deleteCustomRole(id) {
        const role = await this.prisma.customRole.findUnique({
            where: { id },
            include: { _count: { select: { users: true } } },
        });
        if (!role)
            throw new NotFoundException('Role not found.');
        if (role.isSystem) {
            throw new BadRequestException('System default roles cannot be deleted.');
        }
        await this.prisma.user.updateMany({
            where: { customRoleId: id },
            data: { customRoleId: null, role: 'USER' },
        });
        return this.prisma.customRole.delete({ where: { id } });
    }
    async getTeamMembers() {
        await this.seedInitialIfNeeded();
        const team = await this.prisma.user.findMany({
            where: {
                OR: [
                    { role: { in: ['SUPER_ADMIN', 'ADMIN', 'EDITOR'] } },
                    { customRoleId: { not: null } },
                ],
            },
            include: {
                profile: true,
                customRole: true,
            },
            orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
        });
        return team.map((u) => ({
            id: u.id,
            email: u.email,
            name: u.name,
            role: u.role,
            customRoleId: u.customRoleId,
            customRole: u.customRole,
            isActive: u.isActive,
            avatarUrl: u.profile?.avatarUrl,
            profession: u.profile?.profession,
            createdAt: u.createdAt,
        }));
    }
    async addTeamMember(data) {
        const email = data.email.toLowerCase().trim();
        const existing = await this.prisma.user.findUnique({ where: { email } });
        const roleToAssign = data.isSuperAdmin ? 'SUPER_ADMIN' : 'ADMIN';
        if (existing) {
            return this.prisma.user.update({
                where: { id: existing.id },
                data: {
                    role: roleToAssign,
                    customRoleId: data.isSuperAdmin ? null : data.customRoleId || null,
                    name: data.name.trim() || existing.name,
                },
                include: { customRole: true },
            });
        }
        const plainPassword = data.password?.trim() || 'RadarTeam2026!';
        const passwordHash = await bcrypt.hash(plainPassword, 10);
        return this.prisma.user.create({
            data: {
                name: data.name.trim(),
                email,
                passwordHash,
                role: roleToAssign,
                customRoleId: data.isSuperAdmin ? null : data.customRoleId || null,
                isActive: true,
                onboardingDone: true,
            },
            include: { customRole: true },
        });
    }
    async updateTeamMember(id, data) {
        const target = await this.prisma.user.findUnique({ where: { id } });
        if (!target)
            throw new NotFoundException('Team member not found');
        const updateData = {};
        if (data.name !== undefined)
            updateData.name = data.name.trim();
        if (data.isActive !== undefined)
            updateData.isActive = data.isActive;
        if (data.isSuperAdmin !== undefined) {
            if (data.isSuperAdmin) {
                updateData.role = 'SUPER_ADMIN';
                updateData.customRoleId = null;
            }
            else {
                updateData.role = 'ADMIN';
                updateData.customRoleId = data.customRoleId || null;
            }
        }
        else if (data.customRoleId !== undefined) {
            updateData.customRoleId = data.customRoleId;
            updateData.role = 'ADMIN';
        }
        return this.prisma.user.update({
            where: { id },
            data: updateData,
            include: { customRole: true },
        });
    }
    async removeTeamMember(id) {
        const target = await this.prisma.user.findUnique({ where: { id } });
        if (!target)
            throw new NotFoundException('Team member not found');
        return this.prisma.user.update({
            where: { id },
            data: { role: 'USER', customRoleId: null },
        });
    }
};
PermissionsService = PermissionsService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], PermissionsService);
export { PermissionsService };
//# sourceMappingURL=permissions.service.js.map