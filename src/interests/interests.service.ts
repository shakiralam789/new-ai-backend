import { Injectable, Logger, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_INTEREST_CATEGORIES } from './default-interests.js';

@Injectable()
export class InterestsService implements OnModuleInit {
  private readonly logger = new Logger(InterestsService.name);
  private seedingPromise: Promise<void> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.seedInitialIfNeeded();
  }

  /**
   * Automatically seed default interest sectors if the table is empty
   */
  async seedInitialIfNeeded(): Promise<void> {
    if (this.seedingPromise) {
      return this.seedingPromise;
    }

    this.seedingPromise = (async () => {
      try {
        const count = await this.prisma.interestCategory.count();
        if (count > 0) return;

        this.logger.log('Seeding default interest sectors...');
        for (const cat of DEFAULT_INTEREST_CATEGORIES) {
          await this.prisma.interestCategory.upsert({
            where: { slug: cat.slug },
            create: cat,
            update: {},
          });
        }
        this.logger.log(`Seeded ${DEFAULT_INTEREST_CATEGORIES.length} default interest sectors.`);
      } catch (err: any) {
        this.logger.warn(`Failed to auto-seed interest sectors: ${err.message}`);
      } finally {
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

    const topicCountMap = new Map<string, number>();
    for (const t of topicCounts) {
      topicCountMap.set(t.topic, t._count.id);
    }

    return categories.map((cat) => ({
      ...cat,
      subscriberCount: cat._count.userInterests,
      articleCount: topicCountMap.get(cat.slug) || 0,
    }));
  }

  async createCategory(data: {
    nameEn: string;
    nameBn?: string;
    slug?: string;
    icon?: string;
    description?: string;
    keywords?: string[];
    negativeKeywords?: string[];
    sortOrder?: number;
    isActive?: boolean;
  }) {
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

  async updateCategory(
    id: string,
    data: {
      nameEn?: string;
      nameBn?: string;
      slug?: string;
      icon?: string;
      description?: string;
      keywords?: string[];
      negativeKeywords?: string[];
      sortOrder?: number;
      isActive?: boolean;
    },
  ) {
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


  async deleteCategory(id: string) {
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
