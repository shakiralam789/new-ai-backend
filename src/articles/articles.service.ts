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
    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: 'insensitive' } },
        { summary: { contains: params.search, mode: 'insensitive' } },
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

  async addFeedback(userId: string, articleId: string, type: string) {
    await this.findById(articleId);
    return this.prisma.userFeedback.upsert({
      where: { userId_articleId_type: { userId, articleId, type: type as any } },
      create: { userId, articleId, type: type as any },
      update: {},
    });
  }

  async recordReading(userId: string, articleId: string, durationSecs?: number) {
    return this.prisma.readingEvent.create({
      data: { userId, articleId, durationSecs },
    });
  }
}
