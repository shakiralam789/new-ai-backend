import { Injectable, Logger, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService, IntelligenceDossier } from '../ai/ai.service.js';
import Parser from 'rss-parser';
import { fetchPageHtml } from '../common/http/fetch-page.js';
import { fetchPageDescription } from '../common/http/page-description.js';

interface FeedItem {
  title?: string;
  link?: string;
  pubDate?: string;
  creator?: string;
  author?: string;
  content?: string;
  contentSnippet?: string;
  description?: string;
  'content:encoded'?: string;
  mediaContent?: any;
  mediaThumbnail?: any;
  enclosure?: { url?: string };
}

@Injectable()
export class IngestionService implements OnModuleInit {
  private readonly logger = new Logger(IngestionService.name);
  private isIngesting = false;
  private parser = new Parser<Record<string, unknown>, FeedItem>({
    customFields: {
      item: [
        'content:encoded',
        'description',
        ['media:content', 'mediaContent'],
        ['media:thumbnail', 'mediaThumbnail'],
        'enclosure',
      ],
    },
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 BIR/1.0',
    },
  });

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
  ) {}

  async onModuleInit() {
    this.logger.log('🚀 Dynamic live news ingestion engine active.');
    // Check if initial ingestion or image backfill is needed
    setTimeout(async () => {
      try {
        // Start of today in Bangladesh time, independent of the server's time zone.
        const dhakaDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
        const todayStart = new Date(`${dhakaDate}T00:00:00+06:00`);
        const todayCount = await this.prisma.article.count({
          where: { publishedAt: { gte: todayStart } },
        });
        if (todayCount < 20) {
          this.logger.log(`Only ${todayCount} articles found for today. Triggering live RSS ingestion...`);
          await this.ingestAllSources();
        } else {
          await this.backfillMissingImages();
        }
      } catch (err: any) {
        this.logger.warn(`Initial dynamic crawl check deferred: ${err.message}`);
      }
    }, 2500);

    // Dynamic recurring crawl every 30 minutes
    setInterval(async () => {
      try {
        this.logger.log('⏰ Running automatic 30-minute dynamic feed crawl...');
        await this.ingestAllSources();
      } catch (err: any) {
        this.logger.error(`Automated dynamic crawl failed: ${err.message}`);
      }
    }, 30 * 60 * 1000);
  }

  private cleanHtml(str: any): string {
    if (!str) return '';
    let text = '';
    if (typeof str === 'string') {
      text = str;
    } else if (typeof str === 'object') {
      if (str._) text = str._;
      else if (Array.isArray(str.a) && str.a[0]?._) text = str.a[0]._;
      else if (str['#text']) text = str['#text'];
      else if (Array.isArray(str)) text = str.map((s) => (typeof s === 'object' ? s._ || s['#text'] || '' : s)).join(' ');
      else {
        const values = Object.values(str).map((v: any) => (typeof v === 'object' ? v?._ || v?.['#text'] || '' : v));
        text = values.filter((x) => typeof x === 'string' && x.length > 0).join(' ');
      }
    } else {
      text = String(str);
    }
    return text
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
      .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
      .replace(/\{"@context"[\s\S]*?\}(?:\s*\{"@context"[\s\S]*?\})*/g, ' ')
      .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n\n')
      .replace(/<(br|hr)\s*\/?>/gi, '\n\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&lsquo;/g, '‘')
      .replace(/&rsquo;/g, '’')
      .replace(/&ldquo;/g, '“')
      .replace(/&rdquo;/g, '”')
      .replace(/&sbquo;/g, '‚')
      .replace(/&bdquo;/g, '„')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&#039;/g, "'")
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ')
      .replace(/&hellip;/g, '...')
      .replace(/&mdash;/g, '—')
      .replace(/&ndash;/g, '–')
      .replace(/&#8216;/g, '‘')
      .replace(/&#8217;/g, '’')
      .replace(/&#8220;/g, '“')
      .replace(/&#8221;/g, '”')
      .replace(/&#8211;/g, '–')
      .replace(/&#8212;/g, '—')
      .replace(/&#8230;/g, '...')
      .replace(/&#(\d+);/g, (_, dec) => {
        try {
          return String.fromCharCode(parseInt(dec, 10));
        } catch {
          return '';
        }
      })
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
        try {
          return String.fromCharCode(parseInt(hex, 16));
        } catch {
          return '';
        }
      })
      .replace(/\s*\[\s*(?:…|\.{2,}|&hellip;|#8230)\s*\]/gi, '')
      .replace(/\s*\[…\]/gi, '')
      .replace(/\s*\[\.\.\.\]/gi, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s*\n/g, '\n\n')
      .replace(/\s*(?:…|\.{3,})\s*$/g, '')
      .trim();
  }

  /**
   * Maps an AI dossier onto ArticleAnalysis columns. Only what the model returned is
   * stored: no default risks, opportunities or confidence are filled in.
   */
  private toAnalysisData(dossier: IntelligenceDossier) {
    const nonEmpty = (values: Array<string | undefined>) =>
      values.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    return {
      whatChanged: dossier.whatHappened || null,
      whyItMatters: dossier.whyItHappened || null,
      bdImplications: dossier.bdImplications || null,
      firstOrderEffects: nonEmpty([dossier.careerBusinessImpact]),
      secondOrderEffects: nonEmpty([dossier.whatHappensNext]),
      whatToMonitor: nonEmpty(dossier.indicatorsToWatch || []),
      confidenceLevel: dossier.confidenceLevel || null,
      modelVersion: dossier.modelVersion || null,
    };
  }

  private dynamicTopicRules: { slug: string; keywords: string[]; negativeKeywords: string[] }[] = [];
  private lastRulesFetch = 0;

  clearRulesCache() {
    this.dynamicTopicRules = [];
    this.lastRulesFetch = 0;
    this.logger.log('Topic classification dynamic cache cleared.');
  }

  // Loads dynamic topic classification rules configured by super admin in database
  async getTopicRules(force = false) {
    const now = Date.now();
    if (!force && this.dynamicTopicRules.length > 0 && now - this.lastRulesFetch < 60000) {
      return this.dynamicTopicRules;
    }

    try {
      const dbCategories = await this.prisma.interestCategory.findMany({
        where: { isActive: true },
        select: { slug: true, keywords: true, negativeKeywords: true },
      });

      if (dbCategories.length > 0) {
        this.dynamicTopicRules = dbCategories.map((c) => ({
          slug: c.slug,
          keywords: c.keywords || [],
          negativeKeywords: c.negativeKeywords || [],
        }));
        this.lastRulesFetch = now;
        return this.dynamicTopicRules;
      }
    } catch (err: any) {
      this.logger.warn(`Could not load dynamic topic rules from DB: ${err.message}`);
    }

    return this.dynamicTopicRules;
  }

  // Dynamic Topic Classification from database rules with domain & negative safeguards
  classifyTopics(
    text: string,
    rules?: { slug: string; keywords: string[]; negativeKeywords: string[] }[],
  ): { topic: string; confidence: number }[] {
    const lower = text.toLowerCase();
    const tokens = new Set(
      lower
        .split(/[\s,।!?:;'"“”‘’()[\]{}—\-–/\\+*&^%$#@`~<>]+/g)
        .filter((t) => t.length > 0),
    );
    const matches: { topic: string; confidence: number }[] = [];

    // Negative safeguards: Wars, military conflicts, and foreign affairs are NEVER sports
    const isWarConflict = /(?:গাজা|ইসরায়েল|হামাস|ফিলিস্তিন|যুদ্ধ|যুদ্ধবিরতি|জাতিসংঘ|ইউক্রেন|রাশিয়া|রোহিঙ্গা|নিহত|বিমান হামলা|ড্রোন হামলা|ceasefire|gaza|israel|hamas|palestine|war crime|ethnic cleansing|refugee|military strike)/i.test(lower);

    const activeRules = rules && rules.length > 0 ? rules : this.dynamicTopicRules;

    for (const rule of activeRules) {
      // 1. Block sports for war/conflict news
      if (rule.slug === 'sports' && isWarConflict) {
        continue;
      }

      // 2. Check dynamic negative keywords configured by Super Admin
      if (rule.negativeKeywords && rule.negativeKeywords.length > 0) {
        const isBlocked = rule.negativeKeywords.some((neg) => {
          const cleanNeg = neg.trim().toLowerCase();
          if (!cleanNeg) return false;
          return cleanNeg.includes(' ') || cleanNeg.length >= 6
            ? lower.includes(cleanNeg)
            : tokens.has(cleanNeg);
        });
        if (isBlocked) {
          continue;
        }
      }

      let score = 0;
      for (const kw of rule.keywords) {
        const cleanKw = kw.trim().toLowerCase();
        if (!cleanKw) continue;

        // Use token matching for short words to avoid substring collisions
        // e.g. avoid 'গোল' matching 'গোলাবারুদ', 'ধান' matching 'প্রধানমন্ত্রী', 'খেলা' matching 'খেলাফত'
        const matched = cleanKw.includes(' ') || cleanKw.length >= 6
          ? lower.includes(cleanKw)
          : tokens.has(cleanKw);

        if (matched) {
          score += 1;
        }
      }

      if (score > 0) {
        const confidence = Math.min(0.70 + score * 0.1, 0.99);
        matches.push({ topic: rule.slug, confidence });
      }
    }

    if (isWarConflict && !matches.some((m) => m.topic === 'global-affairs')) {
      matches.unshift({ topic: 'global-affairs', confidence: 0.95 });
    }

    if (matches.length === 0) {
      matches.push({ topic: 'politics-governance', confidence: 0.7 });
    }

    // Sort by confidence desc, take top 2
    return matches.sort((a, b) => b.confidence - a.confidence).slice(0, 2);
  }

  // Reclassifies recent articles using newly saved dynamic rules
  async reclassifyArticles(limit = 300) {
    const rules = await this.getTopicRules(true);
    const articles = await this.prisma.article.findMany({
      take: limit,
      orderBy: { publishedAt: 'desc' },
      select: { id: true, title: true, summary: true, content: true },
    });

    let reclassifiedCount = 0;
    for (const article of articles) {
      const text = `${article.title} ${article.summary || ''} ${article.content || ''}`;
      const topics = this.classifyTopics(text, rules);

      await this.prisma.articleTopic.deleteMany({
        where: { articleId: article.id },
      });

      if (topics.length > 0) {
        await this.prisma.articleTopic.createMany({
          data: topics.map((t) => ({
            articleId: article.id,
            topic: t.topic,
            confidence: t.confidence,
          })),
        });
      }
      reclassifiedCount++;
    }

    return {
      success: true,
      articlesProcessed: reclassifiedCount,
      activeRulesCount: rules.length,
    };
  }


  // Dynamic Entity Recognition
  private extractEntities(text: string): { entityType: string; entityName: string; confidence: number }[] {
    const entities: { entityType: string; entityName: string; confidence: number }[] = [];
    const knownEntities = [
      { name: 'Bangladesh Bank', type: 'institution' },
      { name: 'Ministry of Finance', type: 'government' },
      { name: 'Finance Division', type: 'government' },
      { name: 'High Court', type: 'institution' },
      { name: 'Supreme Court', type: 'institution' },
      { name: 'National Board of Revenue', type: 'government' },
      { name: 'Chittagong Port Authority', type: 'institution' },
      { name: 'BGMEA', type: 'trade_body' },
      { name: 'BKMEA', type: 'trade_body' },
      { name: 'BASIS', type: 'trade_body' },
      { name: 'BPPA', type: 'government' },
      { name: 'Dhaka University', type: 'institution' },
      { name: 'Chittagong University', type: 'institution' },
      { name: 'International Monetary Fund', type: 'institution' },
      { name: 'World Bank', type: 'institution' },
      { name: 'BPC', type: 'government' },
    ];

    for (const ent of knownEntities) {
      if (text.includes(ent.name)) {
        entities.push({
          entityName: ent.name,
          entityType: ent.type,
          confidence: 0.95,
        });
      }
    }

    return entities;
  }

  private isValidNewsCoverImage(url: string | null | undefined): boolean {
    if (!url || typeof url !== 'string') return false;
    const cleanUrl = url.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) return false;

    const lower = cleanUrl.toLowerCase();

    // Explicit blacklist of known site logos, default og banners, placeholders, and icons
    const badPatterns = [
      'financial-express.jpg',
      'cu_logo.jpg',
      'editorial_5.png',
      'thumb-sm.gif',
      'defaultog.jpg',
      'defaultog.webp',
      'default-og',
      'placeholder',
      'logo-en.png',
      'logo_dhaka_tribune',
      'banner_7814x143',
      'blank.gif',
      'favicon',
      'avatar',
      'share-icon',
      '/common/logo',
    ];

    for (const bad of badPatterns) {
      if (lower.includes(bad)) {
        // Allow watermark query params if base image is real news photo
        if (bad.includes('dhaka_tribune_logo') && lower.includes('/uploads/media/')) {
          continue;
        }
        return false;
      }
    }

    // Must have standard image extension or format
    const validExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
    const hasExt = validExtensions.some((ext) => lower.includes(ext));
    return hasExt;
  }

  private async fetchRealCoverImage(canonicalUrl: string, item: FeedItem, rawContent: string, domain: string): Promise<string | null> {
    // 1. Check Media RSS: mediaContent or mediaThumbnail
    let candidate = item.mediaContent?.$?.url || item.mediaThumbnail?.$?.url;
    if (!candidate && Array.isArray(item.mediaContent) && item.mediaContent[0]?.$?.url) {
      candidate = item.mediaContent[0].$.url;
    }
    if (this.isValidNewsCoverImage(candidate)) {
      return candidate;
    }

    // 2. Extract authentic og:image / twitter:image from article source page directly
    if (canonicalUrl && (canonicalUrl.startsWith('http://') || canonicalUrl.startsWith('https://'))) {
      // Safe fetch (public hosts only) with a no-shell curl fallback, e.g. for Cloudflare 403s
      const pageHtml = await fetchPageHtml(canonicalUrl, { timeoutMs: 4000 });

      if (pageHtml) {
        const ogMatch =
          pageHtml.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
          pageHtml.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
          pageHtml.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
          pageHtml.match(/<meta[^>]+property=["']og:image:url["'][^>]+content=["']([^"']+)["']/i);

        if (ogMatch && ogMatch[1]) {
          let img = ogMatch[1].trim().replace(/&amp;/g, '&');
          if (img.startsWith('//')) img = 'https:' + img;
          else if (img.startsWith('/')) {
            const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
            img = `https://${cleanDomain}${img}`;
          }

          if (this.isValidNewsCoverImage(img)) {
            return img;
          }
        }
      }
    }

    // 3. Check Enclosure tag
    if (this.isValidNewsCoverImage(item.enclosure?.url)) {
      return item.enclosure!.url!;
    }

    // 4. <img> inside description or content:encoded
    const imgMatch = rawContent.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch && imgMatch[1]) {
      let url = imgMatch[1].trim().replace(/&amp;/g, '&');
      if (url.startsWith('//')) url = `https:${url}`;
      else if (url.startsWith('/')) {
        const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        url = `https://${cleanDomain}${url}`;
      }
      if (this.isValidNewsCoverImage(url)) {
        return url;
      }
    }

    return null;
  }

  async backfillMissingImages() {
    // Only fetch real images for articles that don't have one
    const articlesWithoutImages = await this.prisma.article.findMany({
      where: { imageUrl: null },
      include: { source: true },
      take: 60,
    });

    if (articlesWithoutImages.length === 0) return;

    this.logger.log(`Evaluating real cover images for ${articlesWithoutImages.length} articles...`);
    for (const art of articlesWithoutImages) {
      const realImg = await this.fetchRealCoverImage(art.canonicalUrl, {} as any, art.content || '', art.source.domain);
      if (realImg) {
        await this.prisma.article.update({
          where: { id: art.id },
          data: { imageUrl: realImg },
        });
      }
    }
  }

  // Main Dynamic Ingestion Trigger
  async ingestAllSources(): Promise<{
    success: boolean;
    sourcesChecked: number;
    newArticlesIngested: number;
    totalArticles: number;
    alreadyRunning?: boolean;
  }> {
    // One crawl at a time: the 30-minute timer and a manual admin trigger could otherwise
    // overlap and race on the same feed items.
    if (this.isIngesting) {
      this.logger.warn('Crawl already in progress; skipping this trigger.');
      return {
        success: false,
        alreadyRunning: true,
        sourcesChecked: 0,
        newArticlesIngested: 0,
        totalArticles: await this.prisma.article.count(),
      };
    }
    this.isIngesting = true;
    try {
      return await this.runIngestion();
    } finally {
      this.isIngesting = false;
    }
  }

  private async runIngestion(): Promise<{
    success: boolean;
    sourcesChecked: number;
    newArticlesIngested: number;
    totalArticles: number;
  }> {
    const sources = await this.prisma.newsSource.findMany({
      where: {
        isEnabled: true,
        ingestionMethod: 'RSS',
        feedUrl: { not: null },
      },
    });

    let newArticlesIngested = 0;
    const dynamicRules = await this.getTopicRules();

    for (const source of sources) {
      if (!source.feedUrl) continue;
      this.logger.log(`Fetching live feed from ${source.name} (${source.feedUrl})...`);

      try {
        let feed: any;
        try {
          const res = await fetch(source.feedUrl, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 BIR/1.0',
              Accept: 'application/rss+xml, application/xml, text/xml, */*',
            },
            signal: AbortSignal.timeout(12000),
          });
          const rawText = await res.text();
          // Sanitize stray ampersands that break XML parsers (e.g., & inside query params or titles)
          const sanitizedXml = rawText.replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[a-fA-F0-9]+);)/g, '&amp;');
          feed = await this.parser.parseString(sanitizedXml);
        } catch {
          feed = await this.parser.parseURL(source.feedUrl);
        }

        const items = feed.items || [];
        let sourceNewCount = 0;

        for (const item of items) {
          const title = this.cleanHtml(item.title || '');
          const link = item.link?.trim() || '';
          if (!title || !link) continue;

          // Check if article already exists
          const existing = await this.prisma.article.findUnique({
            where: { canonicalUrl: link },
          });

          if (existing) continue;

          // Extract content & lead
          const rawContent = item['content:encoded'] || item.content || item.description || item.contentSnippet || '';
          // Video posts (e.g. Prothom Alo "bytes") put only a link in the description:
          // links are not article text, and a link alone means there is no text at all.
          let cleanText = withoutLinks(this.cleanHtml(rawContent));
          // No text in the feed (e.g. a video post): use the publisher's page description.
          if (!cleanText) cleanText = (await fetchPageDescription(link, title)) ?? '';
          const summary = cleanText.length > 280 ? cleanText.slice(0, 280) + '...' : cleanText;
          const pubDate = item.pubDate ? new Date(item.pubDate) : new Date();
          // Filter out stale archive articles from RSS (only ingest real fresh articles from the current cycle)
          if (isNaN(pubDate.getTime()) || (Date.now() - pubDate.getTime() > 28 * 60 * 60 * 1000)) {
            continue;
          }

          // AI intelligence dossier. Without one the article is stored with no analysis
          // rather than with template text dressed up as analysis.
          let aiDossier: IntelligenceDossier | null = null;
          if (this.aiService.isAvailable()) {
            try {
              aiDossier = await this.aiService.generateIntelligence(title, summary, source.name);
            } catch (err: any) {
              this.logger.warn(`AI analysis failed; storing article without analysis: ${err.message}`);
            }
          }

          let topics = this.classifyTopics(`${title} ${cleanText}`, dynamicRules);
          if (aiDossier?.topics && Array.isArray(aiDossier.topics) && aiDossier.topics.length > 0) {
            topics = aiDossier.topics.map((t: string) => ({ topic: t, confidence: 0.95 }));
          }
          const entities = this.extractEntities(`${title} ${cleanText}`);
          // Fetch real news cover image directly from article source page
          const imageUrl = await this.fetchRealCoverImage(link, item, rawContent, source.domain);

          const isBangla = source.language === 'bn' || /[\u0980-\u09FF]/.test(title);

          // Store only text that came from the source. Truncated RSS teasers stay short;
          // the article page scrapes the full text from the publisher when it can.
          const fullContent = cleanText;

          let titleBn = isBangla ? title : null;
          let summaryBn = isBangla ? summary || null : null;
          let titleEn = !isBangla ? title : null;
          let summaryEn = !isBangla ? summary || null : null;

          if (!isBangla && this.aiService.isAvailable()) {
            try {
              const trans = await this.aiService.translateArticleToBangla({
                title,
                summary,
              });
              if (trans?.titleBn) {
                titleBn = trans.titleBn;
                // No source summary means nothing to translate; never keep an invented one.
                summaryBn = summary ? trans.summaryBn || null : null;
              }
            } catch (err: any) {
              this.logger.warn(`AI translation to Bangla during ingestion failed: ${err.message}`);
            }
          } else if (isBangla && this.aiService.isAvailable()) {
            try {
              const transEn = await this.aiService.translateArticleToEnglish({
                title,
                summary,
              });
              if (transEn?.titleEn) {
                titleEn = transEn.titleEn;
                // No source summary means nothing to translate; never keep an invented one.
                summaryEn = summary ? transEn.summaryEn || null : null;
              }
            } catch (err: any) {
              this.logger.warn(`AI translation to English during ingestion failed: ${err.message}`);
            }
          }

          // Insert real live article. A concurrent insert of the same URL (unique
          // canonicalUrl) skips this item instead of failing the whole source.
          try {
            await this.prisma.article.create({
              data: {
                sourceId: source.id,
                canonicalUrl: link,
                originalUrl: link,
                title,
                titleBn,
                titleEn,
                summary: summary || null,
                summaryBn,
                summaryEn,
                content: fullContent.slice(0, 10000) || null,
                imageUrl,
                language: isBangla ? 'bn' : (source.language || 'en'),
                status: 'PUBLISHED',
                publishedAt: isNaN(pubDate.getTime()) ? new Date() : pubDate,
                qualityScore: source.reliabilityRating,
                topics: {
                  create: topics.map((t) => ({
                    topic: t.topic,
                    confidence: t.confidence,
                  })),
                },
                entities: {
                  create: entities.map((e) => ({
                    entityType: e.entityType,
                    entityName: e.entityName,
                    confidence: e.confidence,
                  })),
                },
                ...(aiDossier ? { analyses: { create: this.toAnalysisData(aiDossier) } } : {}),
              },
            });
          } catch (err: any) {
            if (err?.code === 'P2002') continue;
            throw err;
          }

          newArticlesIngested++;
          sourceNewCount++;
        }

        // Record successful run
        await this.prisma.sourceFetchRun.create({
          data: {
            sourceId: source.id,
            status: 'success',
            articlesFound: items.length,
            articlesNew: sourceNewCount,
            completedAt: new Date(),
          },
        });

        await this.prisma.newsSource.update({
          where: { id: source.id },
          data: {
            lastFetchAt: new Date(),
            lastFetchError: null,
          },
        });
      } catch (err: any) {
        this.logger.error(`Failed to ingest ${source.name}: ${err.message}`);
        await this.prisma.sourceFetchRun.create({
          data: {
            sourceId: source.id,
            status: 'failed',
            errorMessage: err.message,
            completedAt: new Date(),
          },
        });
        await this.prisma.newsSource.update({
          where: { id: source.id },
          data: {
            lastFetchAt: new Date(),
            lastFetchError: err.message,
          },
        });
      }
    }

    const totalArticles = await this.prisma.article.count();

    return {
      success: true,
      sourcesChecked: sources.length,
      newArticlesIngested,
      totalArticles,
    };
  }

  async reanalyzeArticleWithAi(articleId: string) {
    const article = await this.prisma.article.findUnique({
      where: { id: articleId },
      include: { source: true, analyses: true },
    });
    if (!article) {
      throw new Error(`Article ${articleId} not found`);
    }

    const title = article.title;
    const summary = article.summary || article.content?.slice(0, 300) || title;
    const sourceName = article.source?.name || 'National Media';

    if (!this.aiService.isAvailable()) {
      throw new ServiceUnavailableException('AI analysis is not configured (GEMINI_API_KEY is not set).');
    }
    const dossier = await this.aiService.generateIntelligence(title, summary, sourceName);
    if (!dossier) {
      throw new ServiceUnavailableException('AI analysis is temporarily unavailable. Please try again later.');
    }

    const analysisData = this.toAnalysisData(dossier);
    if (article.analyses && article.analyses.length > 0) {
      await this.prisma.articleAnalysis.update({
        where: { id: article.analyses[0].id },
        data: analysisData,
      });
    } else {
      await this.prisma.articleAnalysis.create({
        data: { articleId: article.id, ...analysisData },
      });
    }

    return {
      success: true,
      articleId,
      modelVersion: dossier.modelVersion,
      dossier,
    };
  }
}

/**
 * Removes web links from feed text. Returns '' when nothing but links (or stray symbols) is
 * left, so a link is never stored, shown or read aloud as an article's summary.
 */
export function withoutLinks(text: string): string {
  const stripped = text
    .replace(/(?:https?:\/\/|www\.)\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /[\p{L}\p{M}\p{N}]{3,}/u.test(stripped) ? stripped : '';
}
