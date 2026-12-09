var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';
import { promises as fs } from 'fs';
import { join } from 'path';
import { JwtService } from '@nestjs/jwt';
import { signUserToken } from '../auth/jwt-config.js';
const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'png', 'webp', 'gif']);
function pickDefined(source, keys) {
    const out = {};
    for (const key of keys) {
        if (source[key] !== undefined)
            out[key] = source[key];
    }
    return out;
}
let UsersService = class UsersService {
    prisma;
    jwtService;
    constructor(prisma, jwtService) {
        this.prisma = prisma;
        this.jwtService = jwtService;
    }
    async changePassword(userId, currentPass, newPass) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        const matches = await bcrypt.compare(currentPass, user.passwordHash);
        if (!matches) {
            throw new BadRequestException('Current password does not match');
        }
        if (!newPass || newPass.length < 6) {
            throw new BadRequestException('New password must be at least 6 characters long');
        }
        const passwordHash = await bcrypt.hash(newPass, 12);
        const updated = await this.prisma.user.update({
            where: { id: userId },
            data: { passwordHash, tokenVersion: { increment: 1 } },
            select: { id: true, email: true, role: true, tokenVersion: true },
        });
        const token = await signUserToken(this.jwtService, updated);
        return { message: 'Password changed successfully', token };
    }
    async getPreferences(userId) {
        let prefs = await this.prisma.userPreference.findUnique({
            where: { userId },
        });
        if (!prefs) {
            prefs = await this.prisma.userPreference.create({
                data: { userId },
            });
        }
        return prefs;
    }
    async updatePreferences(userId, data) {
        const prefs = pickDefined(data, [
            'preferredLanguage',
            'analysisDepth',
            'notificationFrequency',
            'geographicCoverage',
            'quietHoursStart',
            'quietHoursEnd',
            'darkMode',
        ]);
        return this.prisma.userPreference.upsert({
            where: { userId },
            create: { userId, ...prefs },
            update: prefs,
        });
    }
    async getProfile(userId) {
        return this.prisma.userProfile.upsert({
            where: { userId },
            create: { userId },
            update: {},
        });
    }
    async updateProfile(userId, data) {
        const { name } = data;
        const profileData = pickDefined(data, [
            'profession',
            'industry',
            'company',
            'location',
            'bio',
            'avatarUrl',
            'coverUrl',
        ]);
        if (name !== undefined) {
            await this.prisma.user.update({
                where: { id: userId },
                data: { name },
            });
        }
        return this.prisma.userProfile.upsert({
            where: { userId },
            create: { userId, ...profileData },
            update: profileData,
        });
    }
    async saveUserImage(userId, dataUrl, type) {
        if (!dataUrl || typeof dataUrl !== 'string') {
            throw new BadRequestException('Invalid image data provided');
        }
        const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (!matches) {
            throw new BadRequestException('Image must be a valid base64 data URL (e.g. data:image/jpeg;base64,...)');
        }
        let ext = matches[1].toLowerCase();
        if (ext === 'jpeg')
            ext = 'jpg';
        if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
            throw new BadRequestException('Only JPEG, PNG, WebP or GIF images are allowed');
        }
        const base64Data = matches[2];
        const buffer = Buffer.from(base64Data, 'base64');
        if (buffer.length > 10 * 1024 * 1024) {
            throw new BadRequestException('Image file size exceeds 10MB limit');
        }
        const folder = type === 'avatar' ? 'avatars' : 'covers';
        const uploadDir = join(process.cwd(), 'uploads', folder);
        await fs.mkdir(uploadDir, { recursive: true });
        const filename = `${userId}-${Date.now()}.${ext}`;
        const filePath = join(uploadDir, filename);
        await fs.writeFile(filePath, buffer);
        const relativeUrl = `/uploads/${folder}/${filename}`;
        const updateData = type === 'avatar' ? { avatarUrl: relativeUrl } : { coverUrl: relativeUrl };
        await this.prisma.userProfile.upsert({
            where: { userId },
            create: { userId, ...updateData },
            update: updateData,
        });
        return {
            success: true,
            url: relativeUrl,
            type,
        };
    }
    async getPublicProfile(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                name: true,
                isActive: true,
                createdAt: true,
                profile: {
                    select: {
                        profession: true,
                        industry: true,
                        company: true,
                        location: true,
                        bio: true,
                        avatarUrl: true,
                        coverUrl: true,
                    },
                },
                interests: {
                    select: {
                        category: {
                            select: { id: true, slug: true, nameEn: true, nameBn: true, icon: true },
                        },
                    },
                },
            },
        });
        if (!user || !user.isActive) {
            throw new NotFoundException('User not found');
        }
        return {
            id: user.id,
            name: user.name,
            createdAt: user.createdAt,
            profile: user.profile,
            interestCategories: user.interests.map((ui) => ui.category),
        };
    }
    async getUserProfile(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                isActive: true,
                onboardingDone: true,
                createdAt: true,
                profile: true,
                preferences: true,
                interests: {
                    include: {
                        category: {
                            select: {
                                id: true,
                                slug: true,
                                nameEn: true,
                                nameBn: true,
                                icon: true,
                            },
                        },
                    },
                },
                _count: {
                    select: {
                        interests: true,
                        savedArticles: true,
                        readingEvents: true,
                        feedback: true,
                    },
                },
            },
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        if (!user.profile) {
            const profile = await this.prisma.userProfile.create({
                data: { userId },
            });
            user.profile = profile;
        }
        return {
            ...user,
            interestCategories: user.interests.map((ui) => ui.category),
        };
    }
    async findAllUsers(query) {
        const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
        const offset = Math.max(Number(query.offset) || 0, 0);
        const conditions = [];
        if (query.role && query.role !== 'ALL') {
            if (query.role === 'SUPER_ADMIN') {
                conditions.push({ role: 'SUPER_ADMIN' });
            }
            else if (query.role === 'ADMIN') {
                conditions.push({ OR: [{ role: 'ADMIN' }, { customRoleId: { not: null } }] });
            }
            else if (query.role === 'USER') {
                conditions.push({ role: 'USER', customRoleId: null });
            }
            else if (query.role === 'EDITOR') {
                conditions.push({ role: 'EDITOR' });
            }
        }
        if (query.search && query.search.trim()) {
            const term = query.search.trim();
            conditions.push({ OR: [
                    { name: { contains: term, mode: 'insensitive' } },
                    { email: { contains: term, mode: 'insensitive' } },
                    { profile: { profession: { contains: term, mode: 'insensitive' } } },
                    { profile: { company: { contains: term, mode: 'insensitive' } } },
                ] });
        }
        const where = conditions.length > 0 ? { AND: conditions } : {};
        const [users, total, superAdminCount, adminTeamCount, readerCount, editorCount] = await Promise.all([
            this.prisma.user.findMany({
                where,
                take: limit,
                skip: offset,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    email: true,
                    name: true,
                    role: true,
                    customRoleId: true,
                    customRole: {
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                        },
                    },
                    teamInvitationsReceived: {
                        where: { status: 'PENDING' },
                        select: {
                            id: true,
                            customRole: {
                                select: {
                                    id: true,
                                    name: true,
                                },
                            },
                        },
                    },
                    isActive: true,
                    onboardingDone: true,
                    createdAt: true,
                    updatedAt: true,
                    profile: true,
                    interests: {
                        take: 5,
                        include: {
                            category: {
                                select: {
                                    id: true,
                                    slug: true,
                                    nameEn: true,
                                    nameBn: true,
                                    icon: true,
                                },
                            },
                        },
                    },
                    _count: {
                        select: {
                            interests: true,
                            savedArticles: true,
                            readingEvents: true,
                        },
                    },
                },
            }),
            this.prisma.user.count({ where }),
            this.prisma.user.count({ where: { role: 'SUPER_ADMIN' } }),
            this.prisma.user.count({
                where: {
                    OR: [
                        { role: 'ADMIN' },
                        { customRoleId: { not: null } },
                    ],
                },
            }),
            this.prisma.user.count({
                where: {
                    role: 'USER',
                    customRoleId: null,
                },
            }),
            this.prisma.user.count({ where: { role: 'EDITOR' } }),
        ]);
        return {
            users: users.map((u) => ({
                ...u,
                avatarUrl: u.profile?.avatarUrl || null,
                pendingInvitation: u.teamInvitationsReceived?.[0] || null,
                interestCategories: u.interests.map((ui) => ui.category),
            })),
            stats: {
                total: await this.prisma.user.count(),
                superAdminCount,
                adminTeamCount,
                readerCount,
                editorCount,
            },
            total,
            limit,
            offset,
        };
    }
    async updateUserRole(userId, role) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return this.prisma.user.update({
            where: { id: userId },
            data: { role },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                isActive: true,
            },
        });
    }
    async updateUserStatus(userId, isActive) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return this.prisma.user.update({
            where: { id: userId },
            data: { isActive },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                isActive: true,
            },
        });
    }
};
UsersService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        JwtService])
], UsersService);
export { UsersService };
//# sourceMappingURL=users.service.js.map