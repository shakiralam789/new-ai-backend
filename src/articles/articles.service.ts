import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ArticlesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(params: {
    page?: number;
    limit?: number;
    status?: string;
    topic?: string;
    sourceId?: string;
    search?: string;
  }) {
    const page = params.page || 1;
    const limit = Math.min(params.limit || 20, 100);
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (params.status) where.status = params.status;
    if (params.sourceId) where.sourceId = params.sourceId;
    if (params.topic && params.topic !== 'all') {
      where.topics = {
        some: {
          topic: params.topic,
        },
      };
    }
    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: 'insensitive' } },
        { titleBn: { contains: params.search, mode: 'insensitive' } },
        { summary: { contains: params.search, mode: 'insensitive' } },
        { summaryBn: { contains: params.search, mode: 'insensitive' } },
        { content: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    const [articles, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        skip,
        take: limit,
        orderBy: { publishedAt: 'desc' },
        include: {
          source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
          topics: { select: { topic: true, confidence: true } },
          analyses: true,
        },
      }),
      this.prisma.article.count({ where }),
    ]);

    return {
      data: articles,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getPersonalizedFeed(
    userId: string,
    params: { page?: number; limit?: number },
  ) {
    const page = params.page || 1;
    const limit = Math.min(params.limit || 30, 100);
    const skip = (page - 1) * limit;

    // Get user's active interests
    const userInterests = await this.prisma.userInterest.findMany({
      where: { userId },
      include: { category: true },
    });

    const userInterestSlugs = userInterests.map((ui) => ui.category.slug);

    const where: Record<string, unknown> = {
      status: 'PUBLISHED',
    };

    // If user has defined interests, bring articles that match those topics
    if (userInterestSlugs.length > 0) {
      where.topics = {
        some: {
          topic: { in: userInterestSlugs },
        },
      };
    }

    let [articles, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ publishedAt: 'desc' }, { nationalScore: 'desc' }],
        include: {
          source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
          topics: { select: { topic: true, confidence: true } },
          analyses: true,
        },
      }),
      this.prisma.article.count({ where }),
    ]);

    // If matching articles count is low, supplement with top national articles
    if (articles.length < limit && userInterestSlugs.length > 0) {
      const existingIds = articles.map((a) => a.id);
      const remaining = limit - articles.length;
      const fallbackArticles = await this.prisma.article.findMany({
        where: {
          status: 'PUBLISHED',
          id: { notIn: existingIds },
        },
        take: remaining,
        orderBy: [{ nationalScore: 'desc' }, { publishedAt: 'desc' }],
        include: {
          source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
          topics: { select: { topic: true, confidence: true } },
          analyses: true,
        },
      });
      articles = [...articles, ...fallbackArticles];
    }

    // Attach AI personalization metadata
    const enriched = articles.map((art) => {
      const matched = art.topics
        .filter((t) => userInterestSlugs.includes(t.topic))
        .map((t) => t.topic);

      const isMatch = matched.length > 0;
      return {
        ...art,
        isAiRecommended: isMatch,
        matchedInterests: matched,
        recommendationReason: isMatch
          ? `Matched your interest: ${matched.map((m) => m.replace(/-/g, ' ')).join(', ')}`
          : 'Trending Bangladesh Intelligence',
      };
    });

    return {
      data: enriched,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        userInterests: userInterestSlugs,
      },
    };
  }

  async findById(id: string) {
    const article = await this.prisma.article.findUnique({
      where: { id },
      include: {
        source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
        topics: true,
        entities: true,
        analyses: {
          include: { evidence: true },
        },
      },
    });

    if (!article) throw new NotFoundException('Article not found');
    return article;
  }

  async saveArticle(userId: string, articleId: string) {
    await this.findById(articleId);
    return this.prisma.savedArticle.upsert({
      where: { userId_articleId: { userId, articleId } },
      create: { userId, articleId },
      update: {},
    });
  }

  async unsaveArticle(userId: string, articleId: string) {
    await this.prisma.savedArticle.deleteMany({
      where: { userId, articleId },
    });
    return { message: 'Article unsaved' };
  }

  async getSavedArticles(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [saved, total] = await Promise.all([
      this.prisma.savedArticle.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          article: {
            include: {
              source: { select: { id: true, name: true, domain: true } },
              topics: { select: { topic: true } },
              analyses: { take: 1, orderBy: { createdAt: 'desc' } },
            },
          },
        },
      }),
      this.prisma.savedArticle.count({ where: { userId } }),
    ]);

    return {
      data: saved.map((s) => s.article),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async addFeedback(userId: string, articleId: string, rawType: string) {
    await this.findById(articleId);
    const mappedType = (rawType === 'helpful' || rawType === 'RELEVANT' || rawType === 'MORE_LIKE_THIS')
      ? 'RELEVANT'
      : 'IRRELEVANT';
    return this.prisma.userFeedback.upsert({
      where: { userId_articleId_type: { userId, articleId, type: mappedType as any } },
      create: { userId, articleId, type: mappedType as any },
      update: {},
    });
  }

  async recordReading(userId: string, articleId: string, durationSecs?: number) {
    return this.prisma.readingEvent.create({
      data: { userId, articleId, durationSecs },
    });
  }
}
