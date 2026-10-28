var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ArticlesService_1;
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
let ArticlesService = ArticlesService_1 = class ArticlesService {
    prisma;
    aiService;
    logger = new Logger(ArticlesService_1.name);
    constructor(prisma, aiService) {
        this.prisma = prisma;
        this.aiService = aiService;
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
    async getPersonalizedFeed(userId, params) {
        const page = params.page || 1;
        const limit = Math.min(params.limit || 30, 100);
        const skip = (page - 1) * limit;
        const userInterests = await this.prisma.userInterest.findMany({
            where: { userId },
            include: { category: true },
        });
        const userInterestSlugs = userInterests.map((ui) => ui.category.slug);
        const where = {
            status: 'PUBLISHED',
        };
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
        const isTruncated = !article.content ||
            article.content.trim().length < 350 ||
            article.content.trim().endsWith('...');
        if (isTruncated) {
            const enriched = await this.enrichArticleContent(article);
            if (enriched && enriched.length > (article.content?.length || 0)) {
                article.content = enriched;
                this.prisma.article
                    .update({
                    where: { id: article.id },
                    data: { content: enriched },
                })
                    .catch((err) => this.logger.warn(`Failed to persist hydrated article content: ${err.message}`));
            }
        }
        return article;
    }
    async enrichArticleContent(article) {
        const sourceName = article.source?.name || 'News Wire';
        if (article.canonicalUrl) {
            const scraped = await this.scrapeWebArticle(article.canonicalUrl);
            if (scraped && scraped.length >= 350) {
                this.logger.log(`📄 Scraped ${scraped.length} chars of full article from ${article.canonicalUrl}`);
                return scraped;
            }
        }
        if (this.aiService.isAvailable()) {
            try {
                const expanded = await this.aiService.expandFullArticle(article.title, article.summary || article.content || article.title, sourceName, article.language || 'en');
                if (expanded && expanded.length >= 300) {
                    return expanded;
                }
            }
            catch (err) {
                this.logger.warn(`AI article content expansion failed: ${err.message}`);
            }
        }
        return null;
    }
    async scrapeWebArticle(url) {
        try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);
            const res = await fetch(url, {
                signal: controller.signal,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.9,bn;q=0.8',
                },
            });
            clearTimeout(timeout);
            if (!res.ok)
                return null;
            const html = await res.text();
            if (html.includes('Cloudflare') || html.includes('Attention Required'))
                return null;
            const pMatches = html.match(/<p[^>]*>([\s\S]*?)<\/p>/gi);
            if (pMatches && pMatches.length > 2) {
                const cleanParagraphs = pMatches
                    .map((p) => p.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim())
                    .filter((text) => text.length > 60 &&
                    !text.toLowerCase().includes('cookie') &&
                    !text.toLowerCase().includes('rights reserved') &&
                    !text.toLowerCase().includes('privacy policy'));
                if (cleanParagraphs.length >= 2) {
                    return cleanParagraphs.join('\n\n');
                }
            }
        }
        catch {
        }
        return null;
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
    async addFeedback(userId, articleId, rawType) {
        await this.findById(articleId);
        const mappedType = (rawType === 'helpful' || rawType === 'RELEVANT' || rawType === 'MORE_LIKE_THIS')
            ? 'RELEVANT'
            : 'IRRELEVANT';
        return this.prisma.userFeedback.upsert({
            where: { userId_articleId_type: { userId, articleId, type: mappedType } },
            create: { userId, articleId, type: mappedType },
            update: {},
        });
    }
    async recordReading(userId, articleId, durationSecs) {
        return this.prisma.readingEvent.create({
            data: { userId, articleId, durationSecs },
        });
    }
};
ArticlesService = ArticlesService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        AiService])
], ArticlesService);
export { ArticlesService };
//# sourceMappingURL=articles.service.js.map