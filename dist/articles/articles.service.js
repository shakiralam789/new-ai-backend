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
import { AiCacheService } from '../ai-cache/ai-cache.service.js';
import { execSync } from 'child_process';
let ArticlesService = ArticlesService_1 = class ArticlesService {
    prisma;
    aiService;
    cache;
    logger = new Logger(ArticlesService_1.name);
    pgTrgmAvailable = false;
    constructor(prisma, aiService, cache) {
        this.prisma = prisma;
        this.aiService = aiService;
        this.cache = cache;
    }
    async onModuleInit() {
        await this.initFuzzySearch();
    }
    async initFuzzySearch() {
        try {
            await this.prisma.$executeRawUnsafe('CREATE EXTENSION IF NOT EXISTS pg_trgm');
            await this.prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS articles_title_trgm_idx ON articles USING gin (title gin_trgm_ops)');
            await this.prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS articles_title_bn_trgm_idx ON articles USING gin (title_bn gin_trgm_ops)');
            await this.prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS articles_title_en_trgm_idx ON articles USING gin (title_en gin_trgm_ops)');
            await this.prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS articles_summary_trgm_idx ON articles USING gin (summary gin_trgm_ops)');
            await this.prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS articles_summary_bn_trgm_idx ON articles USING gin (summary_bn gin_trgm_ops)');
            this.pgTrgmAvailable = true;
            this.logger.log('🔍 PostgreSQL pg_trgm fuzzy search indexes ready.');
        }
        catch (err) {
            this.pgTrgmAvailable = false;
            this.logger.warn(`pg_trgm unavailable (${err.message}); using JS fuzzy search fallback.`);
        }
    }
    async getDateFilter(dateStr) {
        if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            const start = new Date(`${dateStr}T00:00:00.000Z`);
            const end = new Date(`${dateStr}T23:59:59.999Z`);
            return { gte: start, lte: end, dateStr };
        }
        return null;
    }
    async findAll(params) {
        const page = params.page || 1;
        const limit = Math.min(params.limit || 20, 100);
        const skip = (page - 1) * limit;
        const dateFilter = await this.getDateFilter(params.date);
        if (params.search && params.search.trim()) {
            return this.fuzzySearchArticles({
                ...params,
                search: params.search.trim(),
                page,
                limit,
                skip,
                dateFilter,
            });
        }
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
        if (dateFilter) {
            where.publishedAt = {
                gte: dateFilter.gte,
                lte: dateFilter.lte,
            };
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
        const translatedArticles = await this.ensureTranslations(articles, params.lang);
        return {
            data: translatedArticles,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
                date: dateFilter ? dateFilter.dateStr : 'all',
                isCurrentDate: !params.date || params.date === 'today' || params.date === 'current',
            },
        };
    }
    escapeLikePattern(value) {
        return value.replace(/[\\%_]/g, '\\$&');
    }
    bigramSimilarity(a, b) {
        const s1 = a.toLowerCase().trim();
        const s2 = b.toLowerCase().trim();
        if (!s1 || !s2)
            return 0;
        if (s1 === s2)
            return 1;
        if (s2.includes(s1))
            return 0.9;
        if (s1.length < 2 || s2.length < 2)
            return 0;
        const getBigrams = (str) => {
            const map = new Map();
            for (let i = 0; i < str.length - 1; i++) {
                const bg = str.slice(i, i + 2);
                map.set(bg, (map.get(bg) || 0) + 1);
            }
            return map;
        };
        const bigrams1 = getBigrams(s1);
        const bigrams2 = getBigrams(s2);
        let intersection = 0;
        for (const [bg, count1] of bigrams1.entries()) {
            const count2 = bigrams2.get(bg) || 0;
            intersection += Math.min(count1, count2);
        }
        return (2 * intersection) / (s1.length - 1 + (s2.length - 1));
    }
    async fuzzySearchArticles(params) {
        const { page, limit, skip, dateFilter } = params;
        const cleanSearch = params.search.normalize('NFC').trim();
        const tokens = Array.from(new Set(cleanSearch
            .split(/\s+/)
            .map((t) => t.trim())
            .filter((t) => t.length > 0))).slice(0, 6);
        if (this.pgTrgmAvailable && tokens.length > 0) {
            try {
                const baseConditions = [];
                const baseValues = [];
                const addParam = (val) => {
                    baseValues.push(val);
                    return `$${baseValues.length}`;
                };
                if (params.status) {
                    const p = addParam(params.status);
                    baseConditions.push(`status::text = ${p}`);
                }
                if (params.sourceId) {
                    const p = addParam(params.sourceId);
                    baseConditions.push(`source_id = ${p}`);
                }
                if (params.topic && params.topic !== 'all') {
                    const p = addParam(params.topic);
                    baseConditions.push(`EXISTS (SELECT 1 FROM article_topics at WHERE at.article_id = articles.id AND at.topic = ${p})`);
                }
                if (dateFilter) {
                    const pStart = addParam(dateFilter.gte);
                    const pEnd = addParam(dateFilter.lte);
                    baseConditions.push(`published_at >= ${pStart} AND published_at <= ${pEnd}`);
                }
                const tokenPredicates = [];
                const tokenScores = [];
                for (const tok of tokens) {
                    const tokParam = addParam(tok);
                    const likeParam = addParam(`%${this.escapeLikePattern(tok)}%`);
                    if (tok.length >= 3) {
                        tokenPredicates.push(`(${tokParam} <<% title OR ${tokParam} <<% title_bn OR ${tokParam} <<% title_en OR ${tokParam} <<% summary OR ${tokParam} <<% summary_bn OR ${tokParam} <<% summary_en OR title ILIKE ${likeParam} OR title_bn ILIKE ${likeParam} OR title_en ILIKE ${likeParam} OR summary ILIKE ${likeParam} OR summary_bn ILIKE ${likeParam} OR summary_en ILIKE ${likeParam} OR content ILIKE ${likeParam} OR content_bn ILIKE ${likeParam} OR content_en ILIKE ${likeParam})`);
                        tokenScores.push(`GREATEST(COALESCE(strict_word_similarity(${tokParam}, title), 0), COALESCE(strict_word_similarity(${tokParam}, title_bn), 0), COALESCE(strict_word_similarity(${tokParam}, title_en), 0), COALESCE(strict_word_similarity(${tokParam}, summary), 0) * 0.85, COALESCE(strict_word_similarity(${tokParam}, summary_bn), 0) * 0.85, COALESCE(strict_word_similarity(${tokParam}, summary_en), 0) * 0.85, CASE WHEN title ILIKE ${likeParam} OR title_bn ILIKE ${likeParam} OR title_en ILIKE ${likeParam} THEN 0.95 ELSE 0 END, CASE WHEN content ILIKE ${likeParam} OR content_bn ILIKE ${likeParam} OR content_en ILIKE ${likeParam} THEN 0.5 ELSE 0 END)`);
                    }
                    else {
                        tokenPredicates.push(`(title ILIKE ${likeParam} OR title_bn ILIKE ${likeParam} OR title_en ILIKE ${likeParam} OR summary ILIKE ${likeParam} OR summary_bn ILIKE ${likeParam} OR summary_en ILIKE ${likeParam} OR content ILIKE ${likeParam} OR content_bn ILIKE ${likeParam} OR content_en ILIKE ${likeParam})`);
                        tokenScores.push(`(CASE WHEN title ILIKE ${likeParam} OR title_bn ILIKE ${likeParam} OR title_en ILIKE ${likeParam} THEN 0.9 ELSE 0.45 END)`);
                    }
                }
                const countValues = [...baseValues];
                const fullLikeParam = addParam(`%${this.escapeLikePattern(cleanSearch)}%`);
                const scoreExpr = `(
          (CASE WHEN title ILIKE ${fullLikeParam} OR title_bn ILIKE ${fullLikeParam} OR title_en ILIKE ${fullLikeParam} THEN 2.0 ELSE 0 END)
          + (CASE WHEN summary ILIKE ${fullLikeParam} OR summary_bn ILIKE ${fullLikeParam} OR summary_en ILIKE ${fullLikeParam} THEN 0.8 ELSE 0 END)
          + (${tokenScores.join(' + ')}) / ${tokens.length}.0
        )`;
                const runTrgmPass = async (joinOp) => {
                    const searchExpr = tokenPredicates.length === 1
                        ? tokenPredicates[0]
                        : `(${tokenPredicates.join(` ${joinOp} `)})`;
                    const allConditions = [...baseConditions, searchExpr];
                    const whereSql = allConditions.join(' AND ');
                    return this.prisma.$transaction(async (tx) => {
                        await tx.$executeRawUnsafe('SET LOCAL pg_trgm.strict_word_similarity_threshold = 0.42');
                        const countRows = await tx.$queryRawUnsafe(`SELECT COUNT(*)::int AS total FROM articles WHERE ${whereSql}`, ...countValues);
                        const total = countRows[0]?.total || 0;
                        if (total === 0) {
                            return { total: 0, ids: [] };
                        }
                        const limitParam = `$${baseValues.length + 1}`;
                        const skipParam = `$${baseValues.length + 2}`;
                        const rows = await tx.$queryRawUnsafe(`SELECT id FROM articles WHERE ${whereSql} ORDER BY ${scoreExpr} DESC, published_at DESC NULLS LAST LIMIT ${limitParam} OFFSET ${skipParam}`, ...baseValues, limit, skip);
                        return { total, ids: rows.map((r) => r.id) };
                    });
                };
                let result = await runTrgmPass('AND');
                if (result.total === 0 && tokens.length >= 2) {
                    result = await runTrgmPass('OR');
                }
                if (result.ids.length === 0) {
                    return {
                        data: [],
                        meta: {
                            total: result.total,
                            page,
                            limit,
                            totalPages: Math.ceil(result.total / limit),
                            date: dateFilter ? dateFilter.dateStr : 'all',
                            isCurrentDate: !params.date || params.date === 'today' || params.date === 'current',
                        },
                    };
                }
                const fetched = await this.prisma.article.findMany({
                    where: { id: { in: result.ids } },
                    include: {
                        source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
                        topics: { select: { topic: true, confidence: true } },
                        analyses: true,
                    },
                });
                const byId = new Map(fetched.map((a) => [a.id, a]));
                const ordered = result.ids.map((id) => byId.get(id)).filter(Boolean);
                const translatedArticles = await this.ensureTranslations(ordered, params.lang);
                return {
                    data: translatedArticles,
                    meta: {
                        total: result.total,
                        page,
                        limit,
                        totalPages: Math.ceil(result.total / limit),
                        date: dateFilter ? dateFilter.dateStr : 'all',
                        isCurrentDate: !params.date || params.date === 'today' || params.date === 'current',
                    },
                };
            }
            catch (err) {
                this.logger.warn(`pg_trgm search fallback triggered: ${err.message}`);
            }
        }
        const baseWhere = {};
        if (params.status)
            baseWhere.status = params.status;
        if (params.sourceId)
            baseWhere.sourceId = params.sourceId;
        if (params.topic && params.topic !== 'all') {
            baseWhere.topics = { some: { topic: params.topic } };
        }
        if (dateFilter) {
            baseWhere.publishedAt = { gte: dateFilter.gte, lte: dateFilter.lte };
        }
        const tokenConditions = tokens.map((tok) => ({
            OR: [
                { title: { contains: tok, mode: 'insensitive' } },
                { titleBn: { contains: tok, mode: 'insensitive' } },
                { titleEn: { contains: tok, mode: 'insensitive' } },
                { summary: { contains: tok, mode: 'insensitive' } },
                { summaryBn: { contains: tok, mode: 'insensitive' } },
                { summaryEn: { contains: tok, mode: 'insensitive' } },
                { content: { contains: tok, mode: 'insensitive' } },
            ],
        }));
        let candidates = await this.prisma.article.findMany({
            where: { ...baseWhere, AND: tokenConditions },
            take: 150,
            orderBy: { publishedAt: 'desc' },
            include: {
                source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
                topics: { select: { topic: true, confidence: true } },
                analyses: true,
            },
        });
        if (candidates.length === 0) {
            candidates = await this.prisma.article.findMany({
                where: baseWhere,
                take: 250,
                orderBy: { publishedAt: 'desc' },
                include: {
                    source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
                    topics: { select: { topic: true, confidence: true } },
                    analyses: true,
                },
            });
        }
        const scored = candidates
            .map((art) => {
            const haystacks = [art.title, art.titleBn, art.titleEn, art.summary, art.summaryBn]
                .filter(Boolean)
                .map((s) => String(s));
            let best = 0;
            for (const text of haystacks) {
                best = Math.max(best, this.bigramSimilarity(cleanSearch, text));
                for (const word of text.split(/\s+/)) {
                    for (const tok of tokens) {
                        best = Math.max(best, this.bigramSimilarity(tok, word));
                    }
                }
            }
            return { art, score: best };
        })
            .filter((item) => item.score >= 0.4)
            .sort((a, b) => b.score - a.score);
        const total = scored.length;
        const paged = scored.slice(skip, skip + limit).map((s) => s.art);
        const translatedArticles = await this.ensureTranslations(paged, params.lang);
        return {
            data: translatedArticles,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
                date: dateFilter ? dateFilter.dateStr : 'all',
                isCurrentDate: !params.date || params.date === 'today' || params.date === 'current',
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
        const dateFilter = await this.getDateFilter(params.date);
        if (dateFilter) {
            where.publishedAt = { gte: dateFilter.gte, lte: dateFilter.lte };
        }
        if (userInterestSlugs.length > 0) {
            where.OR = [
                { topics: { some: { topic: { in: userInterestSlugs } } } },
                { nationalScore: { gte: 65 } },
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
        const enriched = articles.map((art) => {
            const matched = art.topics
                ? art.topics.filter((t) => userInterestSlugs.includes(t.topic)).map((t) => t.topic)
                : [];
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
        const translatedEnriched = await this.ensureTranslations(enriched, params.lang);
        return {
            data: translatedEnriched,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
                userInterests: userInterestSlugs,
                date: dateFilter ? dateFilter.dateStr : 'all',
                isCurrentDate: !params.date || params.date === 'today' || params.date === 'current',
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
        const contentTrimmed = article.content?.trim() || '';
        const hasMultipleParagraphs = contentTrimmed.includes('\n\n') || contentTrimmed.includes('\n');
        const isTruncated = !contentTrimmed ||
            contentTrimmed.length < 750 ||
            (!hasMultipleParagraphs && contentTrimmed.length < 900) ||
            contentTrimmed.endsWith('...') ||
            contentTrimmed.endsWith('…');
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
        if (!article.imageUrl && article.canonicalUrl) {
            const resolvedImg = await this.resolveCoverImage(article.canonicalUrl);
            if (resolvedImg) {
                article.imageUrl = resolvedImg;
                this.prisma.article
                    .update({
                    where: { id: article.id },
                    data: { imageUrl: resolvedImg },
                })
                    .catch((err) => this.logger.warn(`Failed to persist resolved cover image: ${err.message}`));
            }
        }
        return article;
    }
    async resolveCoverImage(canonicalUrl) {
        if (!canonicalUrl || (!canonicalUrl.startsWith('http://') && !canonicalUrl.startsWith('https://'))) {
            return null;
        }
        let pageHtml = null;
        try {
            const res = await fetch(canonicalUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.5',
                },
                signal: AbortSignal.timeout(4000),
            });
            if (res.ok) {
                pageHtml = await res.text();
            }
        }
        catch {
        }
        if (!pageHtml) {
            try {
                const safeUrl = canonicalUrl.replace(/"/g, '\\"');
                const cmd = `curl -s -L --max-time 6 --http1.1 -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" -H "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" -H "Accept-Language: en-US,en;q=0.5" "${safeUrl}"`;
                pageHtml = execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
            }
            catch {
            }
        }
        if (pageHtml) {
            const ogMatch = pageHtml.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
                pageHtml.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
                pageHtml.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
                pageHtml.match(/<meta[^>]+property=["']og:image:url["'][^>]+content=["']([^"']+)["']/i);
            if (ogMatch && ogMatch[1]) {
                let img = ogMatch[1].trim().replace(/&amp;/g, '&');
                if (img.startsWith('//'))
                    img = 'https:' + img;
                return img;
            }
        }
        return null;
    }
    async translateArticle(id, targetLang = 'bn', userId) {
        const article = await this.findById(id);
        if (!article)
            throw new NotFoundException('Article not found');
        const isDefaultBangla = (article.language === 'bn') || /[\u0980-\u09FF]/.test(article.title);
        const firstAnalysis = article.analyses?.[0];
        const coalesceKey = `ai:coalesce:translate:${id}:${targetLang}`;
        return this.cache.getOrSet(coalesceKey, async () => {
            if (targetLang === 'bn') {
                if (isDefaultBangla) {
                    return {
                        titleBn: article.title,
                        summaryBn: article.summary,
                        contentBn: article.content,
                        title: article.title,
                        summary: article.summary,
                        content: article.content,
                        dossierBn: firstAnalysis
                            ? {
                                whatHappened: firstAnalysis.whatChanged,
                                whyItHappened: firstAnalysis.whyItMatters,
                                bdImplications: firstAnalysis.bdImplications,
                                careerBusinessImpact: firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                                whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                                indicatorsToWatch: firstAnalysis.whatToMonitor,
                            }
                            : undefined,
                    };
                }
                if (article.titleBn && /[\u0980-\u09FF]/.test(article.titleBn) && article.contentBn && /[\u0980-\u09FF]/.test(article.contentBn)) {
                    this.aiService['usage']?.recordRequest({
                        model: 'gemini-3.1-flash-lite',
                        operation: 'article-translation-bn',
                        callingModule: 'articles.service',
                        userId: userId || null,
                        status: 'SUCCESS',
                        inputTokens: 0,
                        outputTokens: 0,
                        totalTokens: 0,
                        responseTimeMs: 3,
                        cacheStatus: 'HIT',
                        actualApiCalled: false,
                        metadata: { title: article.title.slice(0, 60), articleId: id },
                    });
                    return {
                        titleBn: article.titleBn,
                        summaryBn: article.summaryBn || article.summary,
                        contentBn: article.contentBn,
                        title: article.titleBn,
                        summary: article.summaryBn || article.summary,
                        content: article.contentBn,
                        dossierBn: firstAnalysis
                            ? {
                                whatHappened: firstAnalysis.whatChanged,
                                whyItHappened: firstAnalysis.whyItMatters,
                                bdImplications: firstAnalysis.bdImplications,
                                careerBusinessImpact: firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                                whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                                indicatorsToWatch: firstAnalysis.whatToMonitor,
                            }
                            : undefined,
                    };
                }
                const dossierInput = firstAnalysis
                    ? {
                        whatHappened: firstAnalysis.whatChanged,
                        whyItHappened: firstAnalysis.whyItMatters,
                        bdImplications: firstAnalysis.bdImplications,
                        careerBusinessImpact: firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                        whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                        indicatorsToWatch: firstAnalysis.whatToMonitor,
                    }
                    : null;
                const translation = await this.aiService.translateArticleToBangla({
                    title: (article.titleBn && /[\u0980-\u09FF]/.test(article.titleBn)) ? article.titleBn : article.title,
                    summary: (article.summaryBn && /[\u0980-\u09FF]/.test(article.summaryBn)) ? article.summaryBn : article.summary,
                    content: article.content,
                    dossier: dossierInput,
                });
                if (translation && translation.titleBn && /[\u0980-\u09FF]/.test(translation.titleBn)) {
                    const updateData = {
                        titleBn: translation.titleBn,
                        summaryBn: translation.summaryBn,
                    };
                    if (translation.contentBn) {
                        updateData.contentBn = translation.contentBn;
                    }
                    this.prisma.article
                        .update({
                        where: { id },
                        data: updateData,
                    })
                        .catch((err) => this.logger.warn(`Failed to cache translated titleBn/contentBn: ${err.message}`));
                    if (firstAnalysis && translation.dossierBn) {
                        const d = translation.dossierBn;
                        this.prisma.articleAnalysis
                            .update({
                            where: { id: firstAnalysis.id },
                            data: {
                                whatChanged: d.whatHappened || firstAnalysis.whatChanged,
                                whyItMatters: d.whyItHappened || firstAnalysis.whyItMatters,
                                bdImplications: d.bdImplications || firstAnalysis.bdImplications,
                                firstOrderEffects: d.careerBusinessImpact ? [d.careerBusinessImpact] : firstAnalysis.firstOrderEffects,
                                secondOrderEffects: d.whatHappensNext ? [d.whatHappensNext] : firstAnalysis.secondOrderEffects,
                                whatToMonitor: d.indicatorsToWatch || firstAnalysis.whatToMonitor,
                            },
                        })
                            .catch((err) => this.logger.warn(`Failed to update analysis in Bangla: ${err.message}`));
                    }
                    return {
                        ...translation,
                        title: translation.titleBn,
                        summary: translation.summaryBn,
                        content: translation.contentBn,
                    };
                }
            }
            else if (targetLang === 'en') {
                if (!isDefaultBangla) {
                    return {
                        titleEn: article.title,
                        summaryEn: article.summary,
                        contentEn: article.content,
                        title: article.title,
                        summary: article.summary,
                        content: article.content,
                        dossierEn: firstAnalysis
                            ? {
                                whatHappened: firstAnalysis.whatChanged,
                                whyItHappened: firstAnalysis.whyItMatters,
                                bdImplications: firstAnalysis.bdImplications,
                                careerBusinessImpact: firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                                whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                                indicatorsToWatch: firstAnalysis.whatToMonitor,
                            }
                            : undefined,
                    };
                }
                if (article.titleEn && article.contentEn) {
                    this.aiService['usage']?.recordRequest({
                        model: 'gemini-3.1-flash-lite',
                        operation: 'article-translation-en',
                        callingModule: 'articles.service',
                        userId: userId || null,
                        status: 'SUCCESS',
                        inputTokens: 0,
                        outputTokens: 0,
                        totalTokens: 0,
                        responseTimeMs: 3,
                        cacheStatus: 'HIT',
                        actualApiCalled: false,
                        metadata: { title: article.title.slice(0, 60), articleId: id },
                    });
                    return {
                        titleEn: article.titleEn,
                        summaryEn: article.summaryEn || article.summary,
                        contentEn: article.contentEn || article.content,
                        title: article.titleEn,
                        summary: article.summaryEn || article.summary,
                        content: article.contentEn || article.content,
                        dossierEn: firstAnalysis
                            ? {
                                whatHappened: firstAnalysis.whatChanged,
                                whyItHappened: firstAnalysis.whyItMatters,
                                bdImplications: firstAnalysis.bdImplications,
                                careerBusinessImpact: firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                                whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                                indicatorsToWatch: firstAnalysis.whatToMonitor,
                            }
                            : undefined,
                    };
                }
                const dossierInput = firstAnalysis
                    ? {
                        whatHappened: firstAnalysis.whatChanged,
                        whyItHappened: firstAnalysis.whyItMatters,
                        bdImplications: firstAnalysis.bdImplications,
                        careerBusinessImpact: firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                        whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                        indicatorsToWatch: firstAnalysis.whatToMonitor,
                    }
                    : null;
                const translation = await this.aiService.translateArticleToEnglish({
                    title: article.title,
                    summary: article.summary,
                    content: article.content,
                    dossier: dossierInput,
                });
                if (translation) {
                    const updateData = {
                        titleEn: translation.titleEn,
                        summaryEn: translation.summaryEn,
                        contentEn: translation.contentEn,
                    };
                    this.prisma.article
                        .update({
                        where: { id },
                        data: updateData,
                    })
                        .catch((err) => this.logger.warn(`Failed to cache translated titleEn/contentEn: ${err.message}`));
                    return {
                        ...translation,
                        title: translation.titleEn,
                        summary: translation.summaryEn,
                        content: translation.contentEn,
                    };
                }
            }
            return {
                titleBn: article.titleBn || article.title,
                summaryBn: article.summaryBn || article.summary,
                contentBn: article.content,
                titleEn: article.titleEn || article.title,
                summaryEn: article.summaryEn || article.summary,
                contentEn: article.contentEn || article.content,
                title: article.titleEn || article.title,
                summary: article.summaryEn || article.summary,
                content: article.contentEn || article.content,
            };
        }, { ttlSeconds: 86400 * 30 });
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
            let html = null;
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
                if (res.ok) {
                    html = await res.text();
                }
            }
            catch {
            }
            if (!html || html.includes('Cloudflare') || html.includes('Attention Required')) {
                try {
                    const safeUrl = url.replace(/"/g, '\\"');
                    const cmd = `curl -s -L --max-time 6 --http1.1 -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" -H "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" -H "Accept-Language: en-US,en;q=0.5" "${safeUrl}"`;
                    html = execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
                }
                catch {
                }
            }
            if (!html)
                return null;
            html = html
                .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
                .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
                .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
                .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, ' ');
            const pMatches = html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/gi);
            if (pMatches && pMatches.length > 2) {
                const cleanParagraphs = pMatches
                    .map((p) => p
                    .replace(/<[^>]*>/g, ' ')
                    .replace(/&amp;/g, '&')
                    .replace(/&lt;/g, '<')
                    .replace(/&gt;/g, '>')
                    .replace(/&quot;/g, '"')
                    .replace(/&#039;/g, "'")
                    .replace(/&nbsp;/g, ' ')
                    .replace(/\s+/g, ' ')
                    .trim())
                    .filter((text) => this.isValidNewsParagraph(text));
                if (cleanParagraphs.length >= 2) {
                    return cleanParagraphs.join('\n\n');
                }
            }
        }
        catch {
        }
        return null;
    }
    isValidNewsParagraph(text) {
        if (!text || text.length < 35)
            return false;
        if (text.startsWith('{') ||
            text.includes('@context') ||
            text.includes('schema.org') ||
            text.includes('"@type"') ||
            text.includes('itemListElement')) {
            return false;
        }
        const lower = text.toLowerCase();
        if (lower.includes('cookie') ||
            lower.includes('rights reserved') ||
            lower.includes('privacy policy') ||
            lower.includes('terms of service') ||
            lower.includes('developed by') ||
            lower.includes('channeli.tv') ||
            lower.includes('channelionline') ||
            text.includes('রেডিও ভূমি') ||
            text.includes('আইস্ক্রিন') ||
            text.includes('সর্বস্বত্ব সংরক্ষিত') ||
            text.includes('প্রকাশক:') ||
            text.includes('সম্পাদক:') ||
            text.includes('লাইভ টিভি') ||
            text.includes('অনুসরণ করুন') ||
            text.includes('খুঁজুন') ||
            text.includes('চ্যানেল আই পরিবার') ||
            (text.includes('রাজনীতি') && text.includes('অর্থনীতি') && text.includes('খেলা')) ||
            text.includes('গুগল পছন্দে যুক্ত করুন') ||
            text.includes('আরও পড়ুন') ||
            text.includes('এই মুহূর্তে পাঠকপ্রিয়') ||
            text.includes('পরবর্তী সংবাদ প্রস্তুত হচ্ছে') ||
            text.includes('ইমপ্রেস টেলিফিল্ম') ||
            text.includes('হৃদয়ে বাংলাদেশ')) {
            return false;
        }
        return true;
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
    async getSavedArticles(userId, page = 1, limit = 20, lang) {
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
        const articles = saved.map((s) => s.article);
        const translated = await this.ensureTranslations(articles, lang);
        return {
            data: translated,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }
    async ensureTranslations(articles, targetLang) {
        if (!articles || articles.length === 0 || !targetLang)
            return articles;
        const isEn = targetLang === 'en';
        const isBn = targetLang === 'bn';
        if (isEn) {
            const needsEn = articles.filter((a) => (!a.titleEn || !a.titleEn.trim() || /[\u0980-\u09FF]/.test(a.titleEn)) && /[\u0980-\u09FF]/.test(a.title));
            if (needsEn.length > 0) {
                try {
                    const translated = await this.aiService.batchTranslateHeadlinesToEnglish(needsEn.map((a) => ({ id: a.id, title: a.title, summary: a.summary })));
                    if (translated && translated.length > 0) {
                        const transMap = new Map(translated.map((t) => [t.id, t]));
                        for (const a of articles) {
                            const t = transMap.get(a.id);
                            if (t && t.titleEn && (!/[\u0980-\u09FF]/.test(t.titleEn) || t.titleEn.length > 5)) {
                                a.titleEn = t.titleEn;
                                if (t.summaryEn)
                                    a.summaryEn = t.summaryEn;
                            }
                        }
                        await Promise.all(translated
                            .filter((t) => t.titleEn && (!/[\u0980-\u09FF]/.test(t.titleEn) || t.titleEn.length > 5))
                            .map((t) => this.prisma.article
                            .update({
                            where: { id: t.id },
                            data: { titleEn: t.titleEn, summaryEn: t.summaryEn },
                        })
                            .catch(() => null)));
                    }
                }
                catch (err) {
                    this.logger.warn(`Batch English translation error: ${err.message}`);
                }
            }
        }
        else if (isBn) {
            const needsBn = articles.filter((a) => (!a.titleBn || !/[\u0980-\u09FF]/.test(a.titleBn)) && !/[\u0980-\u09FF]/.test(a.title));
            if (needsBn.length > 0) {
                try {
                    const translated = await this.aiService.batchTranslateHeadlinesToBangla(needsBn.map((a) => ({ id: a.id, title: a.title, summary: a.summary })));
                    if (translated && translated.length > 0) {
                        const transMap = new Map(translated.map((t) => [t.id, t]));
                        for (const a of articles) {
                            const t = transMap.get(a.id);
                            if (t && t.titleBn && /[\u0980-\u09FF]/.test(t.titleBn)) {
                                a.titleBn = t.titleBn;
                                if (t.summaryBn)
                                    a.summaryBn = t.summaryBn;
                            }
                        }
                        await Promise.all(translated
                            .filter((t) => t.titleBn && /[\u0980-\u09FF]/.test(t.titleBn))
                            .map((t) => this.prisma.article
                            .update({
                            where: { id: t.id },
                            data: { titleBn: t.titleBn, summaryBn: t.summaryBn },
                        })
                            .catch(() => null)));
                    }
                }
                catch (err) {
                    this.logger.warn(`Batch Bangla translation error: ${err.message}`);
                }
            }
        }
        return articles;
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
    async getStrategicQuestions(articleId, lang = 'en') {
        const article = await this.findById(articleId);
        if (!article)
            throw new NotFoundException('Article not found');
        const isBn = lang === 'bn';
        const cached = isBn ? article.strategicQuestionsBn : article.strategicQuestionsEn;
        const titleToUse = isBn ? (article.titleBn || article.title) : (article.titleEn || article.title);
        const summaryToUse = isBn ? (article.summaryBn || article.summary) : (article.summaryEn || article.summary);
        const contentToUse = isBn ? article.content : (article.contentEn || article.content);
        const generateDynamicInquiries = (qList) => {
            const q1 = qList[0]?.question || '';
            const q2 = qList[1]?.question || '';
            if (isBn) {
                return [
                    q1 ? `${q1}` : `এই সংবাদের মূল সারসংক্ষেপ ও প্রেক্ষাপট কী?`,
                    q2 ? `${q2}` : `এর ফলে সংশ্লিষ্ট খাত বা বাজারে কী পরিবর্তন আসবে?`,
                    `"${titleToUse.slice(0, 45)}..." - এর দীর্ঘমেয়াদি প্রভাব কী হতে পারে?`,
                    `প্রতিবেদনে কোন গুরুত্বপূর্ণ দিকগুলোর উত্তর এখনো দেওয়া হয়নি?`,
                ];
            }
            return [
                q1 ? `${q1}` : `What are the core context and takeaways of this report?`,
                q2 ? `${q2}` : `What are the forward-looking impacts and policy implications?`,
                `How does "${titleToUse.slice(0, 50)}..." impact stakeholders?`,
                `What crucial aspects or questions remain unanswered in this dispatch?`,
            ];
        };
        if (cached) {
            if (!Array.isArray(cached) && Array.isArray(cached.questions) && cached.questions.length >= 2) {
                const inquiries = Array.isArray(cached.suggestedInquiries) && cached.suggestedInquiries.length > 0
                    ? cached.suggestedInquiries
                    : generateDynamicInquiries(cached.questions);
                return { questions: cached.questions, suggestedInquiries: inquiries };
            }
            if (Array.isArray(cached) && cached.length >= 2) {
                return { questions: cached, suggestedInquiries: generateDynamicInquiries(cached) };
            }
        }
        const aiResult = await this.aiService.generateStrategicQuestions({
            title: titleToUse,
            summary: summaryToUse,
            content: contentToUse,
            sourceName: article.source?.name,
        }, lang);
        if (aiResult && Array.isArray(aiResult.questions) && aiResult.questions.length >= 2) {
            const suggestedInquiries = aiResult.suggestedInquiries && aiResult.suggestedInquiries.length > 0
                ? aiResult.suggestedInquiries
                : generateDynamicInquiries(aiResult.questions);
            const toStore = {
                questions: aiResult.questions,
                suggestedInquiries,
            };
            const updateData = isBn
                ? { strategicQuestionsBn: toStore }
                : { strategicQuestionsEn: toStore };
            this.prisma.article
                .update({
                where: { id: articleId },
                data: updateData,
            })
                .catch((err) => this.logger.warn(`Failed to cache strategic questions & dynamic inquiries: ${err.message}`));
            return {
                questions: aiResult.questions,
                suggestedInquiries,
            };
        }
        const firstAnalysis = article.analyses?.[0];
        const fallbackQuestions = isBn
            ? [
                {
                    question: `এই ঘটনাটি কেন বাংলাদেশের বর্তমান প্রেক্ষাপটে অত্যন্ত তাৎপর্যপূর্ণ?`,
                    answer: firstAnalysis?.bdImplications || article.summary || 'এটি সংশ্লিষ্ট খাতের নীতি নির্ধারণ ও বাজার স্থিতিশীলতায় ভূমিকা রাখবে।',
                },
                {
                    question: `সামনের দিনগুলোতে এই পরিস্থিতির সম্ভাব্য প্রভাব ও কী লক্ষ্য রাখা উচিত?`,
                    answer: firstAnalysis?.secondOrderEffects?.[0] || 'আসন্ন মাসগুলোতে সংশ্লিষ্ট কর্তৃপক্ষের আনুষ্ঠানিক নির্দেশনা এবং বাজার প্রতিক্রিয়ার ওপর নজর রাখা প্রয়োজন।',
                },
            ]
            : [
                {
                    question: `What is the core significance of this development in the current context?`,
                    answer: firstAnalysis?.bdImplications || article.summary || 'This directly affects policy stability and sector-specific operational certainty.',
                },
                {
                    question: `What are the forward-looking ramifications and what should stakeholders monitor next?`,
                    answer: firstAnalysis?.secondOrderEffects?.[0] || 'Stakeholders should monitor upcoming administrative notices and market response in the coming weeks.',
                },
            ];
        return {
            questions: fallbackQuestions,
            suggestedInquiries: generateDynamicInquiries(fallbackQuestions),
        };
    }
    async chatWithArticle(articleId, message, history = [], lang = 'en', userId) {
        const article = await this.findById(articleId);
        if (!article)
            throw new NotFoundException('Article not found');
        const isBn = lang === 'bn';
        const titleToUse = isBn ? (article.titleBn || article.title) : (article.titleEn || article.title);
        const summaryToUse = isBn ? (article.summaryBn || article.summary) : (article.summaryEn || article.summary);
        const contentToUse = isBn ? article.content : (article.contentEn || article.content);
        let userProfession = undefined;
        if (userId) {
            const userProfile = await this.prisma.userProfile.findUnique({
                where: { userId },
                select: { profession: true },
            });
            if (userProfile?.profession) {
                userProfession = userProfile.profession;
            }
        }
        const reply = await this.aiService.chatWithArticle({
            title: titleToUse,
            summary: summaryToUse,
            content: contentToUse,
            sourceName: article.source?.name,
        }, message, history, lang, userId, userProfession);
        return { reply };
    }
};
ArticlesService = ArticlesService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        AiService,
        AiCacheService])
], ArticlesService);
export { ArticlesService };
//# sourceMappingURL=articles.service.js.map