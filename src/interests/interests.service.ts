import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class InterestsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllCategories() {
    return this.prisma.interestCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async getUserInterests(userId: string) {
    return this.prisma.userInterest.findMany({
      where: { userId },
      include: { category: true },
    });
  }

  async setUserInterests(userId: string, categoryIds: string[]) {
    // Remove existing and replace
    await this.prisma.$transaction([
      this.prisma.userInterest.deleteMany({ where: { userId } }),
      ...categoryIds.map((categoryId) =>
        this.prisma.userInterest.create({
          data: { userId, categoryId },
        }),
      ),
    ]);

    // Mark onboarding as done if interests are selected
    if (categoryIds.length > 0) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { onboardingDone: true },
      });
    }

    // Initialize interest scores
    await this.initializeInterestScores(userId, categoryIds);

    return this.getUserInterests(userId);
  }

  async resetUserInterests(userId: string) {
    await this.prisma.$transaction([
      this.prisma.userInterest.deleteMany({ where: { userId } }),
      this.prisma.userInterestScore.deleteMany({ where: { userId } }),
    ]);

    return { message: 'Interests reset successfully' };
  }

  private async initializeInterestScores(
    userId: string,
    categoryIds: string[],
  ) {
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
}
