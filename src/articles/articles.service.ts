import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
import { AiCacheService } from '../ai-cache/ai-cache.service.js';
import { execSync } from 'child_process';

@Injectable()
export class ArticlesService {
  private readonly logger = new Logger(ArticlesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly cache: AiCacheService,
  ) {}

  /**
   * Helper to parse a date filter.
   * If dateStr is undefined, empty, or 'today'/'current':
   *   Filters to current calendar date in Bangladesh (Asia/Dhaka, +06:00).
   * If dateStr is a specific date 'YYYY-MM-DD':
   *   Filters to that exact calendar date.
   * If dateStr is 'all':
   *   No date filter applied.
   */
  public async getDateFilter(dateStr?: string): Promise<{ gte: Date; lte: Date; dateStr: string } | null> {
    if (dateStr === 'all') {
      return null;
    }

    let targetDateStr: string;

    if (!dateStr || dateStr === 'today' || dateStr === 'current') {
      const now = new Date();
      const bstTime = new Date(now.getTime() + 6 * 60 * 60 * 1000);
      const y = bstTime.getUTCFullYear();
      const m = String(bstTime.getUTCMonth() + 1).padStart(2, '0');
      const d = String(bstTime.getUTCDate()).padStart(2, '0');
      targetDateStr = `${y}-${m}-${d}`;

      // In PostgreSQL, published_at is timestamp without time zone storing BST local time.
      const todayStart = new Date(`${targetDateStr}T00:00:00.000Z`);
      const todayEnd = new Date(`${targetDateStr}T23:59:59.999Z`);
      const todayCount = await this.prisma.article.count({
        where: {
          status: 'PUBLISHED',
          publishedAt: { gte: todayStart, lte: todayEnd },
        },
      });

      // If today has articles, strictly filter to today
      if (todayCount > 0) {
        return { gte: todayStart, lte: todayEnd, dateStr: targetDateStr };
      }

      // If today has 0 articles yet (e.g. past midnight before fresh crawl),
      // dynamically fallback to the latest available day that has published news
      const latestArticle = await this.prisma.article.findFirst({
        where: { status: 'PUBLISHED' },
        orderBy: { publishedAt: 'desc' },
        select: { publishedAt: true },
      });

      if (latestArticle?.publishedAt) {
        const ly = latestArticle.publishedAt.getUTCFullYear();
        const lm = String(latestArticle.publishedAt.getUTCMonth() + 1).padStart(2, '0');
        const ld = String(latestArticle.publishedAt.getUTCDate()).padStart(2, '0');
        targetDateStr = `${ly}-${lm}-${ld}`;
      }
    } else {
      const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (match) {
        targetDateStr = dateStr;
      } else {
        return null;
      }
    }

    const start = new Date(`${targetDateStr}T00:00:00.000Z`);
    const end = new Date(`${targetDateStr}T23:59:59.999Z`);

    return { gte: start, lte: end, dateStr: targetDateStr };
  }

  async findAll(params: {
    page?: number;
    limit?: number;
    status?: string;
    topic?: string;
    sourceId?: string;
    search?: string;
    lang?: string;
    date?: string;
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

    // Date filtering (defaults to current date unless 'all' or explicit past date)
    const dateFilter = await this.getDateFilter(params.date);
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

  async getPersonalizedFeed(
    userId: string,
    params: { page?: number; limit?: number; lang?: string; date?: string },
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

    // Date filtering
    const dateFilter = await this.getDateFilter(params.date);
    const dateKey = dateFilter ? dateFilter.dateStr : 'all';

    // Shared Topic Content Cache:
    // If the user has interest slugs, fetch candidates per topic utilizing shared caching.
    // If user has no interests, fetch top national candidates.
    const topicCandidatesMap = new Map<string, any>();

    // Shared topic lookup helper with Redis caching
    const getCachedTopicArticles = async (topic: string): Promise<any[]> => {
      const cacheKey = `ai:feed:topic:${topic}:${dateKey}`;
      return (
        (await this.cache.getOrSet(
          cacheKey,
          async () => {
            const topicWhere: Record<string, unknown> = {
              status: 'PUBLISHED',
              topics: { some: { topic } },
            };
            if (dateFilter) {
              topicWhere.publishedAt = { gte: dateFilter.gte, lte: dateFilter.lte };
            }
            return this.prisma.article.findMany({
              where: topicWhere,
              take: 50,
              orderBy: [{ nationalScore: 'desc' }, { publishedAt: 'desc' }],
              include: {
                source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
                topics: { select: { topic: true, confidence: true } },
                analyses: true,
              },
            });
          },
          { ttlSeconds: 300, tags: [`feed:${dateKey}`] }, // 5 mins cache for dynamic breaking news
        )) || []
      );
    };

    if (userInterestSlugs.length > 0) {
      // Parallel retrieval from shared topic caches
      const topicResults = await Promise.all(
        userInterestSlugs.map((slug) => getCachedTopicArticles(slug)),
      );
      for (const list of topicResults) {
        for (const art of list) {
          if (!topicCandidatesMap.has(art.id)) {
            topicCandidatesMap.set(art.id, art);
          }
        }
      }
    }

    // Top national fallback pool shared cache
    const getCachedNationalArticles = async (): Promise<any[]> => {
      const cacheKey = `ai:feed:national:${dateKey}`;
      return (
        (await this.cache.getOrSet(
          cacheKey,
          async () => {
            const natWhere: Record<string, unknown> = { status: 'PUBLISHED' };
            if (dateFilter) {
              natWhere.publishedAt = { gte: dateFilter.gte, lte: dateFilter.lte };
            }
            return this.prisma.article.findMany({
              where: natWhere,
              take: 60,
              orderBy: [{ nationalScore: 'desc' }, { publishedAt: 'desc' }],
              include: {
                source: { select: { id: true, name: true, domain: true, reliabilityRating: true } },
                topics: { select: { topic: true, confidence: true } },
                analyses: true,
              },
            });
          },
          { ttlSeconds: 300, tags: [`feed:${dateKey}`] },
        )) || []
      );
    };

    const nationalPool = await getCachedNationalArticles();
    for (const art of nationalPool) {
      if (!topicCandidatesMap.has(art.id)) {
        topicCandidatesMap.set(art.id, art);
      }
    }

    // ─── Individual User Personalization & Scoring ───────────────────────────
    // Score each candidate article individually based on user's exact interest matches
    const allCandidates = Array.from(topicCandidatesMap.values());
    const scoredCandidates = allCandidates.map((art) => {
      const matched = art.topics
        ? art.topics.filter((t: any) => userInterestSlugs.includes(t.topic)).map((t: any) => t.topic)
        : [];

      const isMatch = matched.length > 0;
      // Personalization score: matched interests boost + national score + recency
      const matchScore = matched.length * 100;
      const baseScore = Number(art.nationalScore || 0);
      const pubTime = new Date(art.publishedAt || art.createdAt).getTime();
      const userPersonalizedRank = matchScore + baseScore * 10 + Math.floor(pubTime / 1000000);

      return {
        ...art,
        isAiRecommended: isMatch,
        matchedInterests: matched,
        recommendationReason: isMatch
          ? `Matched your interest: ${matched.map((m: string) => m.replace(/-/g, ' ')).join(', ')}`
          : 'Trending Bangladesh Intelligence',
        _rankScore: userPersonalizedRank,
      };
    });

    // Sort according to user's personalized ranking
    scoredCandidates.sort((a, b) => b._rankScore - a._rankScore);

    const total = scoredCandidates.length;
    const paginated = scoredCandidates.slice(skip, skip + limit);

    // Clean internal ranking field
    const cleaned = paginated.map(({ _rankScore, ...rest }) => rest);
    const translatedEnriched = await this.ensureTranslations(cleaned, params.lang);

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

    // If content is truncated (less than 750 chars, only 1 paragraph with < 900 chars, or ends with '...'), automatically hydrate full content
    const contentTrimmed = article.content?.trim() || '';
    const hasMultipleParagraphs = contentTrimmed.includes('\n\n') || contentTrimmed.includes('\n');
    const isTruncated =
      !contentTrimmed ||
      contentTrimmed.length < 750 ||
      (!hasMultipleParagraphs && contentTrimmed.length < 900) ||
      contentTrimmed.endsWith('...') ||
      contentTrimmed.endsWith('…');

    if (isTruncated) {
      const enriched = await this.enrichArticleContent(article);
      if (enriched && enriched.length > (article.content?.length || 0)) {
        article.content = enriched;
        // Persist to database in background so subsequent visits load instantly
        this.prisma.article
          .update({
            where: { id: article.id },
            data: { content: enriched },
          })
          .catch((err) => this.logger.warn(`Failed to persist hydrated article content: ${err.message}`));
      }
    }

    // If imageUrl is missing, dynamically resolve the authentic cover image on-the-fly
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

  private async resolveCoverImage(canonicalUrl: string): Promise<string | null> {
    if (!canonicalUrl || (!canonicalUrl.startsWith('http://') && !canonicalUrl.startsWith('https://'))) {
      return null;
    }
    let pageHtml: string | null = null;
    try {
      const res = await fetch(canonicalUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        pageHtml = await res.text();
      }
    } catch {
      // Ignore
    }

    if (!pageHtml) {
      try {
        const safeUrl = canonicalUrl.replace(/"/g, '\\"');
        const cmd = `curl -s -L --max-time 6 --http1.1 -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" -H "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" -H "Accept-Language: en-US,en;q=0.5" "${safeUrl}"`;
        pageHtml = execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
      } catch {
        // Ignore
      }
    }

    if (pageHtml) {
      const ogMatch =
        pageHtml.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
        pageHtml.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
        pageHtml.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
        pageHtml.match(/<meta[^>]+property=["']og:image:url["'][^>]+content=["']([^"']+)["']/i);

      if (ogMatch && ogMatch[1]) {
        let img = ogMatch[1].trim().replace(/&amp;/g, '&');
        if (img.startsWith('//')) img = 'https:' + img;
        return img;
      }
    }
    return null;
  }

  /**
    * Translates an article (title, summary, full content, and 6-question dossier) into Bengali or English.
   */
  async translateArticle(id: string, targetLang = 'bn', userId?: string) {
    const article = await this.findById(id);
    if (!article) throw new NotFoundException('Article not found');

    const isDefaultBangla = (article.language === 'bn') || /[\u0980-\u09FF]/.test(article.title);
    const firstAnalysis = article.analyses?.[0];

    // Single-Flight Distributed Key for concurrent translation requests across all users
    const coalesceKey = `ai:coalesce:translate:${id}:${targetLang}`;

    return this.cache.getOrSet(
      coalesceKey,
      async () => {
        if (targetLang === 'bn') {
          // If article is default Bangla, do NOT translate it to Bangla; return original directly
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
                    careerBusinessImpact:
                      firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                    whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                    indicatorsToWatch: firstAnalysis.whatToMonitor,
                  }
                : undefined,
            };
          }

          // If already cached in Bangla in DB
          if (article.titleBn && (article as any).contentBn && /[\u0980-\u09FF]/.test((article as any).contentBn)) {
            // Record cache hit for telemetry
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
              contentBn: (article as any).contentBn,
              title: article.titleBn,
              summary: article.summaryBn || article.summary,
              content: (article as any).contentBn,
              dossierBn: firstAnalysis
                ? {
                    whatHappened: firstAnalysis.whatChanged,
                    whyItHappened: firstAnalysis.whyItMatters,
                    bdImplications: firstAnalysis.bdImplications,
                    careerBusinessImpact:
                      firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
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
                careerBusinessImpact:
                  firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                indicatorsToWatch: firstAnalysis.whatToMonitor,
              }
            : null;

          const translation = await this.aiService.translateArticleToBangla({
            title: article.titleBn || article.title,
            summary: article.summaryBn || article.summary,
            content: article.content,
            dossier: dossierInput,
          });

          if (translation) {
            // Cache translated titleBn, summaryBn, and contentBn in DB
            const updateData: Record<string, any> = {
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

            return translation;
          }
        } else if (targetLang === 'en') {
          // If article is default English, do NOT translate it to English; return original directly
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
                    careerBusinessImpact:
                      firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
                    whatHappensNext: firstAnalysis.secondOrderEffects?.[0],
                    indicatorsToWatch: firstAnalysis.whatToMonitor,
                  }
                : undefined,
            };
          }

          // If already cached in English in DB
          if (article.titleEn && article.contentEn) {
            // Record cache hit for telemetry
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
                    careerBusinessImpact:
                      firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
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
                careerBusinessImpact:
                  firstAnalysis.opportunities?.[0] || firstAnalysis.firstOrderEffects?.[0],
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
            // Cache translated titleEn, summaryEn, and contentEn in DB
            const updateData: Record<string, any> = {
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
      },
      { ttlSeconds: 86400 * 30 },
    );
  }

  /**
   * Enriches an article with full multi-paragraph text using web extraction
   * and Gemini AI journalistic expansion.
   */
  async enrichArticleContent(article: {
    id: string;
    title: string;
    summary?: string | null;
    content?: string | null;
    canonicalUrl?: string | null;
    source?: { name: string } | null;
    language?: string | null;
  }): Promise<string | null> {
    const sourceName = article.source?.name || 'News Wire';

    // 1. Try scraping original source page if canonicalUrl is available
    if (article.canonicalUrl) {
      const scraped = await this.scrapeWebArticle(article.canonicalUrl);
      if (scraped && scraped.length >= 350) {
        this.logger.log(`📄 Scraped ${scraped.length} chars of full article from ${article.canonicalUrl}`);
        return scraped;
      }
    }

    // 2. If blocked or unavailable, use AI journalistic synthesizer to generate comprehensive dispatch
    if (this.aiService.isAvailable()) {
      try {
        const expanded = await this.aiService.expandFullArticle(
          article.title,
          article.summary || article.content || article.title,
          sourceName,
          article.language || 'en',
        );
        if (expanded && expanded.length >= 300) {
          return expanded;
        }
      } catch (err: any) {
        this.logger.warn(`AI article content expansion failed: ${err.message}`);
      }
    }

    return null;
  }

  /**
   * Scrapes body paragraphs from news articles, ignoring ads/scripts/cookies
   */
  private async scrapeWebArticle(url: string): Promise<string | null> {
    try {
      let html: string | null = null;
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9,bn;q=0.8',
          },
        });
        clearTimeout(timeout);
        if (res.ok) {
          html = await res.text();
        }
      } catch {
        // fetch failed or timed out
      }

      // Resilient curl fallback if direct fetch blocked or failed
      if (!html || html.includes('Cloudflare') || html.includes('Attention Required')) {
        try {
          const safeUrl = url.replace(/"/g, '\\"');
          const cmd = `curl -s -L --max-time 6 --http1.1 -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" -H "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" -H "Accept-Language: en-US,en;q=0.5" "${safeUrl}"`;
          html = execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
        } catch {
          // ignore curl error
        }
      }

      if (!html) return null;

      // 1. Strip all scripts, styles, noscript, and iframe tags and their inner content
      html = html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
        .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
        .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, ' ');

      const pMatches = html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/gi);
      if (pMatches && pMatches.length > 2) {
        const cleanParagraphs = pMatches
          .map((p) =>
            p
              .replace(/<[^>]*>/g, ' ')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&#039;/g, "'")
              .replace(/&nbsp;/g, ' ')
              .replace(/\s+/g, ' ')
              .trim(),
          )
          .filter((text) => this.isValidNewsParagraph(text));

        if (cleanParagraphs.length >= 2) {
          return cleanParagraphs.join('\n\n');
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  private isValidNewsParagraph(text: string): boolean {
    if (!text || text.length < 35) return false;
    // Reject JSON-LD or script remnants
    if (
      text.startsWith('{') ||
      text.includes('@context') ||
      text.includes('schema.org') ||
      text.includes('"@type"') ||
      text.includes('itemListElement')
    ) {
      return false;
    }
    // Reject cookie / policy / publisher boilerplate / navigation menus
    const lower = text.toLowerCase();
    if (
      lower.includes('cookie') ||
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
      text.includes('হৃদয়ে বাংলাদেশ')
    ) {
      return false;
    }
    return true;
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

  async getSavedArticles(userId: string, page = 1, limit = 20, lang?: string) {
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

  /**
   * Ensures articles returned have translations for the requested language.
   * If lang === 'en', translates missing titleEn for Bengali articles.
   * If lang === 'bn', translates missing titleBn for English articles.
   */
  async ensureTranslations(articles: any[], targetLang?: string): Promise<any[]> {
    if (!articles || articles.length === 0 || !targetLang) return articles;

    const isEn = targetLang === 'en';
    const isBn = targetLang === 'bn';

    if (isEn) {
      const needsEn = articles.filter(
        (a) => !a.titleEn && /[\u0980-\u09FF]/.test(a.title),
      );

      // Fire-and-forget translation in background without blocking user response
      if (needsEn.length > 0 && this.aiService.isAvailable()) {
        this.aiService
          .batchTranslateHeadlinesToEnglish(
            needsEn.slice(0, 10).map((a) => ({ id: a.id, title: a.title, summary: a.summary })),
          )
          .then((translated) => {
            if (translated && translated.length > 0) {
              Promise.all(
                translated.map((t) =>
                  this.prisma.article
                    .update({
                      where: { id: t.id },
                      data: { titleEn: t.titleEn, summaryEn: t.summaryEn },
                    })
                    .catch(() => null),
                ),
              ).catch(() => null);
            }
          })
          .catch((err: any) => {
            this.logger.warn(`Batch English translation background error: ${err.message}`);
          });
      }
    } else if (isBn) {
      const needsBn = articles.filter(
        (a) => (!a.titleBn || !/[\u0980-\u09FF]/.test(a.titleBn)) && !/[\u0980-\u09FF]/.test(a.title),
      );

      // Fire-and-forget translation in background without blocking user response
      if (needsBn.length > 0 && this.aiService.isAvailable()) {
        this.aiService
          .batchTranslateHeadlinesToBangla(
            needsBn.slice(0, 10).map((a) => ({ id: a.id, title: a.title, summary: a.summary })),
          )
          .then((translated) => {
            if (translated && translated.length > 0) {
              Promise.all(
                translated.map((t) =>
                  this.prisma.article
                    .update({
                      where: { id: t.id },
                      data: { titleBn: t.titleBn, summaryBn: t.summaryBn },
                    })
                    .catch(() => null),
                ),
              ).catch(() => null);
            }
          })
          .catch((err: any) => {
            this.logger.warn(`Batch Bangla translation background error: ${err.message}`);
          });
      }
    }

    return articles;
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

  async getStrategicQuestions(articleId: string, lang = 'en') {
    const article = await this.findById(articleId);
    if (!article) throw new NotFoundException('Article not found');

    const isBn = lang === 'bn';
    const cached = isBn ? (article as any).strategicQuestionsBn : (article as any).strategicQuestionsEn;

    // Helper for article-specific dynamic inquiries fallback
    const titleToUse = isBn ? (article.titleBn || article.title) : (article.titleEn || article.title);
    const summaryToUse = isBn ? (article.summaryBn || article.summary) : (article.summaryEn || article.summary);
    const contentToUse = isBn ? article.content : (article.contentEn || article.content);

    const generateDynamicInquiries = (qList: Array<{ question: string; answer?: string }>) => {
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

    // If fully cached with suggestedInquiries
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

    const aiResult = await this.aiService.generateStrategicQuestions(
      {
        title: titleToUse,
        summary: summaryToUse,
        content: contentToUse,
        sourceName: article.source?.name,
      },
      lang,
    );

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

    // Fallback if AI is momentarily busy: synthesize 2 relevant questions from analysis or title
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

  async chatWithArticle(
    articleId: string,
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
    lang = 'en',
    userId?: string | null,
  ) {
    const article = await this.findById(articleId);
    if (!article) throw new NotFoundException('Article not found');

    const isBn = lang === 'bn';
    const titleToUse = isBn ? (article.titleBn || article.title) : (article.titleEn || article.title);
    const summaryToUse = isBn ? (article.summaryBn || article.summary) : (article.summaryEn || article.summary);
    const contentToUse = isBn ? article.content : (article.contentEn || article.content);

    const reply = await this.aiService.chatWithArticle(
      {
        title: titleToUse,
        summary: summaryToUse,
        content: contentToUse,
        sourceName: article.source?.name,
      },
      message,
      history,
      lang,
      userId,
    );

    return { reply };
  }
}
