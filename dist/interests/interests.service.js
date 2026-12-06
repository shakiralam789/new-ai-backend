var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var InterestsService_1;
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_INTEREST_CATEGORIES } from './default-interests.js';
let InterestsService = InterestsService_1 = class InterestsService {
    prisma;
    logger = new Logger(InterestsService_1.name);
    seedingPromise = null;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async onModuleInit() {
        await this.seedInitialIfNeeded();
    }
    async seedInitialIfNeeded() {
        if (this.seedingPromise) {
            return this.seedingPromise;
        }
        this.seedingPromise = (async () => {
            try {
                const count = await this.prisma.interestCategory.count();
                if (count > 0)
                    return;
                this.logger.log('Seeding default interest sectors...');
                for (const cat of DEFAULT_INTEREST_CATEGORIES) {
                    await this.prisma.interestCategory.upsert({
                        where: { slug: cat.slug },
                        create: cat,
                        update: {},
                    });
                }
                this.logger.log(`Seeded ${DEFAULT_INTEREST_CATEGORIES.length} default interest sectors.`);
            }
            catch (err) {
                this.logger.warn(`Failed to auto-seed interest sectors: ${err.message}`);
            }
            finally {
                this.seedingPromise = null;
            }
        })();
        return this.seedingPromise;
    }
    async getAllCategories() {
        await this.seedInitialIfNeeded();
        return this.prisma.interestCategory.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
        });
    }
    async getAllAdminCategories() {
        await this.seedInitialIfNeeded();
        const categories = await this.prisma.interestCategory.findMany({
            orderBy: { sortOrder: 'asc' },
            include: {
                _count: {
                    select: {
                        userInterests: true,
                    },
                },
            },
        });
        const topicCounts = await this.prisma.articleTopic.groupBy({
            by: ['topic'],
            _count: { id: true },
        });
        const topicCountMap = new Map();
        for (const t of topicCounts) {
            topicCountMap.set(t.topic, t._count.id);
        }
        return categories.map((cat) => ({
            ...cat,
            subscriberCount: cat._count.userInterests,
            articleCount: topicCountMap.get(cat.slug) || 0,
        }));
    }
    async createCategory(data) {
        const slug = (data.slug || data.nameEn)
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, '')
            .replace(/[\s_-]+/g, '-')
            .replace(/^-+|-+$/g, '');
        const existing = await this.prisma.interestCategory.findUnique({
            where: { slug },
        });
        if (existing) {
            throw new BadRequestException(`Interest category with slug '${slug}' already exists`);
        }
        let sortOrder = data.sortOrder;
        if (sortOrder === undefined) {
            const last = await this.prisma.interestCategory.findFirst({
                orderBy: { sortOrder: 'desc' },
            });
            sortOrder = (last?.sortOrder ?? 0) + 1;
        }
        return this.prisma.interestCategory.create({
            data: {
                slug,
                nameEn: data.nameEn.trim(),
                nameBn: data.nameBn?.trim() || data.nameEn.trim(),
                icon: data.icon?.trim() || '📌',
                description: data.description?.trim(),
                keywords: Array.isArray(data.keywords) ? data.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean) : [],
                negativeKeywords: Array.isArray(data.negativeKeywords) ? data.negativeKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean) : [],
                sortOrder,
                isActive: data.isActive !== undefined ? data.isActive : true,
            },
        });
    }
    async updateCategory(id, data) {
        const existing = await this.prisma.interestCategory.findUnique({
            where: { id },
        });
        if (!existing) {
            throw new NotFoundException('Interest category not found');
        }
        if (data.slug && data.slug !== existing.slug) {
            const conflict = await this.prisma.interestCategory.findUnique({
                where: { slug: data.slug },
            });
            if (conflict) {
                throw new BadRequestException(`Category with slug '${data.slug}' already exists`);
            }
        }
        return this.prisma.interestCategory.update({
            where: { id },
            data: {
                ...(data.nameEn !== undefined ? { nameEn: data.nameEn.trim() } : {}),
                ...(data.nameBn !== undefined ? { nameBn: data.nameBn.trim() } : {}),
                ...(data.slug !== undefined ? { slug: data.slug.trim() } : {}),
                ...(data.icon !== undefined ? { icon: data.icon.trim() } : {}),
                ...(data.description !== undefined ? { description: data.description.trim() } : {}),
                ...(data.keywords !== undefined ? { keywords: Array.isArray(data.keywords) ? data.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean) : [] } : {}),
                ...(data.negativeKeywords !== undefined ? { negativeKeywords: Array.isArray(data.negativeKeywords) ? data.negativeKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean) : [] } : {}),
                ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
                ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
            },
        });
    }
    async deleteCategory(id) {
        const existing = await this.prisma.interestCategory.findUnique({
            where: { id },
        });
        if (!existing) {
            throw new NotFoundException('Interest category not found');
        }
        await this.prisma.interestCategory.delete({
            where: { id },
        });
        return { success: true, message: `Category '${existing.nameEn}' deleted successfully` };
    }
    async getUserInterests(userId) {
        return this.prisma.userInterest.findMany({
            where: { userId },
            include: { category: true },
        });
    }
    async setUserInterests(userId, categoryIds) {
        await this.prisma.$transaction([
            this.prisma.userInterest.deleteMany({ where: { userId } }),
            ...categoryIds.map((categoryId) => this.prisma.userInterest.create({
                data: { userId, categoryId },
            })),
        ]);
        if (categoryIds.length > 0) {
            await this.prisma.user.update({
                where: { id: userId },
                data: { onboardingDone: true },
            });
        }
        await this.initializeInterestScores(userId, categoryIds);
        return this.getUserInterests(userId);
    }
    async resetUserInterests(userId) {
        await this.prisma.$transaction([
            this.prisma.userInterest.deleteMany({ where: { userId } }),
            this.prisma.userInterestScore.deleteMany({ where: { userId } }),
        ]);
        return { message: 'Interests reset successfully' };
    }
    async initializeInterestScores(userId, categoryIds) {
        for (const categoryId of categoryIds) {
            await this.prisma.userInterestScore.upsert({
                where: {
                    userId_categoryId: { userId, categoryId },
                },
                create: {
                    userId,
                    categoryId,
                    explicitScore: 1.0,
                    behavioralScore: 0,
                    combinedScore: 1.0,
                },
                update: {
                    explicitScore: 1.0,
                    combinedScore: 1.0,
                },
            });
        }
    }
};
InterestsService = InterestsService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], InterestsService);
export { InterestsService };
//# sourceMappingURL=interests.service.js.map