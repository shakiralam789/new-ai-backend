var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
let InterestsService = class InterestsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getAllCategories() {
        return this.prisma.interestCategory.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
        });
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
InterestsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], InterestsService);
export { InterestsService };
//# sourceMappingURL=interests.service.js.map