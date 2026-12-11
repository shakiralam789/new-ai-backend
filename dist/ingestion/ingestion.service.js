var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var IngestionService_1;
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
import Parser from 'rss-parser';
import { fetchPageHtml } from '../common/http/fetch-page.js';
import { fetchPageDescription } from '../common/http/page-description.js';
let IngestionService = IngestionService_1 = class IngestionService {
    prisma;
    aiService;
    logger = new Logger(IngestionService_1.name);
    isIngesting = false;
    parser = new Parser({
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
    constructor(prisma, aiService) {
        this.prisma = prisma;
        this.aiService = aiService;
    }
    async onModuleInit() {
        this.logger.log('🚀 Dynamic live news ingestion engine active.');
        setTimeout(async () => {
            try {
                const dhakaDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
                const todayStart = new Date(`${dhakaDate}T00:00:00+06:00`);
                const todayCount = await this.prisma.article.count({
                    where: { publishedAt: { gte: todayStart } },
                });
                if (todayCount < 20) {
                    this.logger.log(`Only ${todayCount} articles found for today. Triggering live RSS ingestion...`);
                    await this.ingestAllSources();
                }
                else {
                    await this.backfillMissingImages();
                }
            }
            catch (err) {
                this.logger.warn(`Initial dynamic crawl check deferred: ${err.message}`);
            }
        }, 2500);
        setInterval(async () => {
            try {
                this.logger.log('⏰ Running automatic 30-minute dynamic feed crawl...');
                await this.ingestAllSources();
            }
            catch (err) {
                this.logger.error(`Automated dynamic crawl failed: ${err.message}`);
            }
        }, 30 * 60 * 1000);
    }
    cleanHtml(str) {
        if (!str)
            return '';
        let text = '';
        if (typeof str === 'string') {
            text = str;
        }
        else if (typeof str === 'object') {
            if (str._)
                text = str._;
            else if (Array.isArray(str.a) && str.a[0]?._)
                text = str.a[0]._;
            else if (str['#text'])
                text = str['#text'];
            else if (Array.isArray(str))
                text = str.map((s) => (typeof s === 'object' ? s._ || s['#text'] || '' : s)).join(' ');
            else {
                const values = Object.values(str).map((v) => (typeof v === 'object' ? v?._ || v?.['#text'] || '' : v));
                text = values.filter((x) => typeof x === 'string' && x.length > 0).join(' ');
            }
        }
        else {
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
            }
            catch {
                return '';
            }
        })
            .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
            try {
                return String.fromCharCode(parseInt(hex, 16));
            }
            catch {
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
    toAnalysisData(dossier) {
        const nonEmpty = (values) => values.filter((v) => typeof v === 'string' && v.trim().length > 0);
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
    dynamicTopicRules = [];
    lastRulesFetch = 0;
    clearRulesCache() {
        this.dynamicTopicRules = [];
        this.lastRulesFetch = 0;
        this.logger.log('Topic classification dynamic cache cleared.');
    }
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
        }
        catch (err) {
            this.logger.warn(`Could not load dynamic topic rules from DB: ${err.message}`);
        }
        return this.dynamicTopicRules;
    }
    classifyTopics(text, rules) {
        const lower = text.toLowerCase();
        const tokens = new Set(lower
            .split(/[\s,।!?:;'"“”‘’()[\]{}—\-–/\\+*&^%$#@`~<>]+/g)
            .filter((t) => t.length > 0));
        const matches = [];
        const isWarConflict = /(?:গাজা|ইসরায়েল|হামাস|ফিলিস্তিন|যুদ্ধ|যুদ্ধবিরতি|জাতিসংঘ|ইউক্রেন|রাশিয়া|রোহিঙ্গা|নিহত|বিমান হামলা|ড্রোন হামলা|ceasefire|gaza|israel|hamas|palestine|war crime|ethnic cleansing|refugee|military strike)/i.test(lower);
        const activeRules = rules && rules.length > 0 ? rules : this.dynamicTopicRules;
        for (const rule of activeRules) {
            if (rule.slug === 'sports' && isWarConflict) {
                continue;
            }
            if (rule.negativeKeywords && rule.negativeKeywords.length > 0) {
                const isBlocked = rule.negativeKeywords.some((neg) => {
                    const cleanNeg = neg.trim().toLowerCase();
                    if (!cleanNeg)
                        return false;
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
                if (!cleanKw)
                    continue;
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
        return matches.sort((a, b) => b.confidence - a.confidence).slice(0, 2);
    }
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
    extractEntities(text) {
        const entities = [];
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
    isValidNewsCoverImage(url) {
        if (!url || typeof url !== 'string')
            return false;
        const cleanUrl = url.trim();
        if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://'))
            return false;
        const lower = cleanUrl.toLowerCase();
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
                if (bad.includes('dhaka_tribune_logo') && lower.includes('/uploads/media/')) {
                    continue;
                }
                return false;
            }
        }
        const validExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
        const hasExt = validExtensions.some((ext) => lower.includes(ext));
        return hasExt;
    }
    async fetchRealCoverImage(canonicalUrl, item, rawContent, domain) {
        let candidate = item.mediaContent?.$?.url || item.mediaThumbnail?.$?.url;
        if (!candidate && Array.isArray(item.mediaContent) && item.mediaContent[0]?.$?.url) {
            candidate = item.mediaContent[0].$.url;
        }
        if (this.isValidNewsCoverImage(candidate)) {
            return candidate;
        }
        if (canonicalUrl && (canonicalUrl.startsWith('http://') || canonicalUrl.startsWith('https://'))) {
            const pageHtml = await fetchPageHtml(canonicalUrl, { timeoutMs: 4000 });
            if (pageHtml) {
                const ogMatch = pageHtml.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
                    pageHtml.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
                    pageHtml.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
                    pageHtml.match(/<meta[^>]+property=["']og:image:url["'][^>]+content=["']([^"']+)["']/i);
                if (ogMatch && ogMatch[1]) {
                    let img = ogMatch[1].trim().replace(/&amp;/g, '&');
                    if (img.startsWith('//'))
                        img = 'https:' + img;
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
        if (this.isValidNewsCoverImage(item.enclosure?.url)) {
            return item.enclosure.url;
        }
        const imgMatch = rawContent.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (imgMatch && imgMatch[1]) {
            let url = imgMatch[1].trim().replace(/&amp;/g, '&');
            if (url.startsWith('//'))
                url = `https:${url}`;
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
        const articlesWithoutImages = await this.prisma.article.findMany({
            where: { imageUrl: null },
            include: { source: true },
            take: 60,
        });
        if (articlesWithoutImages.length === 0)
            return;
        this.logger.log(`Evaluating real cover images for ${articlesWithoutImages.length} articles...`);
        for (const art of articlesWithoutImages) {
            const realImg = await this.fetchRealCoverImage(art.canonicalUrl, {}, art.content || '', art.source.domain);
            if (realImg) {
                await this.prisma.article.update({
                    where: { id: art.id },
                    data: { imageUrl: realImg },
                });
            }
        }
    }
    async ingestAllSources() {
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
        }
        finally {
            this.isIngesting = false;
        }
    }
    async runIngestion() {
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
            if (!source.feedUrl)
                continue;
            this.logger.log(`Fetching live feed from ${source.name} (${source.feedUrl})...`);
            try {
                let feed;
                try {
                    const res = await fetch(source.feedUrl, {
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 BIR/1.0',
                            Accept: 'application/rss+xml, application/xml, text/xml, */*',
                        },
                        signal: AbortSignal.timeout(12000),
                    });
                    const rawText = await res.text();
                    const sanitizedXml = rawText.replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[a-fA-F0-9]+);)/g, '&amp;');
                    feed = await this.parser.parseString(sanitizedXml);
                }
                catch {
                    feed = await this.parser.parseURL(source.feedUrl);
                }
                const items = feed.items || [];
                let sourceNewCount = 0;
                for (const item of items) {
                    const title = this.cleanHtml(item.title || '');
                    const link = item.link?.trim() || '';
                    if (!title || !link)
                        continue;
                    const existing = await this.prisma.article.findUnique({
                        where: { canonicalUrl: link },
                    });
                    if (existing)
                        continue;
                    const rawContent = item['content:encoded'] || item.content || item.description || item.contentSnippet || '';
                    let cleanText = withoutLinks(this.cleanHtml(rawContent));
                    if (!cleanText)
                        cleanText = (await fetchPageDescription(link, title)) ?? '';
                    const summary = cleanText.length > 280 ? cleanText.slice(0, 280) + '...' : cleanText;
                    const pubDate = item.pubDate ? new Date(item.pubDate) : new Date();
                    if (isNaN(pubDate.getTime()) || (Date.now() - pubDate.getTime() > 28 * 60 * 60 * 1000)) {
                        continue;
                    }
                    let aiDossier = null;
                    if (this.aiService.isAvailable()) {
                        try {
                            aiDossier = await this.aiService.generateIntelligence(title, summary, source.name);
                        }
                        catch (err) {
                            this.logger.warn(`AI analysis failed; storing article without analysis: ${err.message}`);
                        }
                    }
                    let topics = this.classifyTopics(`${title} ${cleanText}`, dynamicRules);
                    if (aiDossier?.topics && Array.isArray(aiDossier.topics) && aiDossier.topics.length > 0) {
                        topics = aiDossier.topics.map((t) => ({ topic: t, confidence: 0.95 }));
                    }
                    const entities = this.extractEntities(`${title} ${cleanText}`);
                    const imageUrl = await this.fetchRealCoverImage(link, item, rawContent, source.domain);
                    const isBangla = source.language === 'bn' || /[\u0980-\u09FF]/.test(title);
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
                                summaryBn = summary ? trans.summaryBn || null : null;
                            }
                        }
                        catch (err) {
                            this.logger.warn(`AI translation to Bangla during ingestion failed: ${err.message}`);
                        }
                    }
                    else if (isBangla && this.aiService.isAvailable()) {
                        try {
                            const transEn = await this.aiService.translateArticleToEnglish({
                                title,
                                summary,
                            });
                            if (transEn?.titleEn) {
                                titleEn = transEn.titleEn;
                                summaryEn = summary ? transEn.summaryEn || null : null;
                            }
                        }
                        catch (err) {
                            this.logger.warn(`AI translation to English during ingestion failed: ${err.message}`);
                        }
                    }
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
                    }
                    catch (err) {
                        if (err?.code === 'P2002')
                            continue;
                        throw err;
                    }
                    newArticlesIngested++;
                    sourceNewCount++;
                }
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
            }
            catch (err) {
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
    async reanalyzeArticleWithAi(articleId) {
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
        }
        else {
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
};
IngestionService = IngestionService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        AiService])
], IngestionService);
export { IngestionService };
export function withoutLinks(text) {
    const stripped = text
        .replace(/(?:https?:\/\/|www\.)\S+/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return /[\p{L}\p{M}\p{N}]{3,}/u.test(stripped) ? stripped : '';
}
//# sourceMappingURL=ingestion.service.js.map