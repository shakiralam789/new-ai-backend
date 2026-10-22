var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
let ArticlesService = class ArticlesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(params) {
        const page = params.page || 1;
        const limit = Math.min(params.limit || 20, 100);
        const skip = (page - 1) * limit;
        const where = {};
        if (params.status)
            where.status = params.status;
        if (params.sourceId)
            where.sourceId = params.sourceId;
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
    async findById(id) {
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
        if (!article)
            throw new NotFoundException('Article not found');
        return article;
    }
    async saveArticle(userId, articleId) {
        await this.findById(articleId);
        return this.prisma.savedArticle.upsert({
            where: { userId_articleId: { userId, articleId } },
            create: { userId, articleId },
            update: {},
        });
    }
    async unsaveArticle(userId, articleId) {
        await this.prisma.savedArticle.deleteMany({
            where: { userId, articleId },
        });
        return { message: 'Article unsaved' };
    }
    async getSavedArticles(userId, page = 1, limit = 20) {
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
    async addFeedback(userId, articleId, type) {
        await this.findById(articleId);
        return this.prisma.userFeedback.upsert({
            where: { userId_articleId_type: { userId, articleId, type: type } },
            create: { userId, articleId, type: type },
            update: {},
        });
    }
    async recordReading(userId, articleId, durationSecs) {
        return this.prisma.readingEvent.create({
            data: { userId, articleId, durationSecs },
        });
    }
};
ArticlesService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], ArticlesService);
export { ArticlesService };
//# sourceMappingURL=articles.service.js.map