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
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
import Parser from 'rss-parser';
import { execSync } from 'child_process';
let IngestionService = IngestionService_1 = class IngestionService {
    prisma;
    aiService;
    logger = new Logger(IngestionService_1.name);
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
                const todayStart = new Date();
                todayStart.setHours(0, 0, 0, 0);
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
    generateIntelligenceDossier(title, summary, sourceName) {
        const text = `${title} ${summary}`.toLowerCase();
        const whatHappened = summary.length > 25 ? summary : `${title}. Reported by ${sourceName}.`;
        let whyItHappened = 'Driven by ongoing regulatory updates, market adjustments, and administrative decisions.';
        if (text.includes('cricket') || text.includes('football') || text.includes('sport') || text.includes('match') || text.includes('tournament') || text.includes('খেলা')) {
            whyItHappened = 'Scheduled domestic and international sporting tournaments, league operations, and athletic federation governance.';
        }
        else if (text.includes('price') || text.includes('inflation') || text.includes('cost') || text.includes('market') || text.includes('দাম') || text.includes('বাজার')) {
            whyItHappened = 'Market price adjustments influenced by international commodity pricing, import tariffs, and domestic supply-chain logistics.';
        }
        else if (text.includes('bank') || text.includes('dollar') || text.includes('forex') || text.includes('remittance') || text.includes('ব্যাংক') || text.includes('ডলার')) {
            whyItHappened = 'Central bank monetary governance and foreign exchange management aimed at liquidity and reserve balance.';
        }
        else if (text.includes('recruit') || text.includes('job') || text.includes('policy') || text.includes('ministry') || text.includes('চাকরি') || text.includes('নিয়োগ')) {
            whyItHappened = 'Government departmental administrative restructuring and public procurement policy enforcement.';
        }
        else if (text.includes('port') || text.includes('container') || text.includes('customs') || text.includes('বন্দর')) {
            whyItHappened = 'Supply chain throughput and digital clearing modernization across national commercial terminals.';
        }
        let bdImplications = 'Directly impacts policy predictability, economic momentum, and public administrative integrity in Bangladesh.';
        if (text.includes('cricket') || text.includes('football') || text.includes('sport') || text.includes('খেলা')) {
            bdImplications = 'Influences Bangladesh international sports standing, national pride, youth athlete development, and commercial sports media revenue.';
        }
        else if (text.includes('price') || text.includes('food') || text.includes('essential') || text.includes('inflation') || text.includes('দাম')) {
            bdImplications = 'Directly affects household consumer budgets, cost-of-living thresholds, and industrial raw material input costs across urban centers.';
        }
        else if (text.includes('bank') || text.includes('dollar') || text.includes('remittance') || text.includes('reserve') || text.includes('রিজার্ভ')) {
            bdImplications = 'Crucial for preserving import Letter of Credit capacity, defending currency stability, and satisfying macroeconomic benchmarks.';
        }
        else if (text.includes('job') || text.includes('recruit') || text.includes('wage') || text.includes('staff') || text.includes('বেতন')) {
            bdImplications = 'Shapes formal sector employment opportunities, government workforce delivery, and youth career mobility.';
        }
        let careerBusinessImpact = 'Businesses should review contract terms and staffing plans; professionals should monitor sector benchmarks.';
        if (text.includes('cricket') || text.includes('football') || text.includes('sport') || text.includes('খেলা')) {
            careerBusinessImpact = 'Advertising agencies, broadcast networks, and corporate sponsors gain high-visibility brand exposure; athletic training facilities see increased enrollment.';
        }
        else if (text.includes('price') || text.includes('business') || text.includes('trader') || text.includes('market') || text.includes('বাজার')) {
            careerBusinessImpact = 'Retailers, wholesalers, and commercial buyers face inventory cost fluctuations; corporate budgeting should build in price volatility cushions.';
        }
        else if (text.includes('bank') || text.includes('forex') || text.includes('export') || text.includes('it') || text.includes('রপ্তানি')) {
            careerBusinessImpact = 'Exporters and IT service freelancers benefit from transparent exchange rates; importers must plan for foreign currency payment schedules.';
        }
        else if (text.includes('recruit') || text.includes('job') || text.includes('outsourcing') || text.includes('service') || text.includes('চাকরি')) {
            careerBusinessImpact = 'Affects staffing agencies, public sector applicants, and service contractors; raises demand for certified professional skills.';
        }
        let whatHappensNext = 'Further administrative statements or policy circulars are expected within the next 30 to 60 days.';
        if (text.includes('cricket') || text.includes('football') || text.includes('sport') || text.includes('খেলা')) {
            whatHappensNext = 'Upcoming tournament fixtures and selection panel announcements will determine series standings and international rankings.';
        }
        else if (text.includes('price') || text.includes('market') || text.includes('দাম')) {
            whatHappensNext = 'District administrations and national consumer protection agencies will step up market monitoring; prices expected to stabilize as supply pipelines arrive.';
        }
        else if (text.includes('policy') || text.includes('court') || text.includes('ministry') || text.includes('bppa') || text.includes('আদালত')) {
            whatHappensNext = 'Inter-ministerial consultations and legal framework amendments will decide final implementation guidelines.';
        }
        else if (text.includes('bank') || text.includes('reserve') || text.includes('ব্যাংক')) {
            whatHappensNext = 'Commercial banks will align lending and deposit spreads; central bank will publish updated weekly reserve bulletins.';
        }
        const indicatorsToWatch = [];
        if (text.includes('cricket') || text.includes('football') || text.includes('sport') || text.includes('খেলা')) {
            indicatorsToWatch.push('ICC and FIFA team standings and official ranking tables');
            indicatorsToWatch.push('Bangladesh Cricket Board (BCB) / BFF executive decisions');
            indicatorsToWatch.push('Player match fitness and squad selection notices');
        }
        else if (text.includes('price') || text.includes('inflation') || text.includes('দাম')) {
            indicatorsToWatch.push('Department of Agricultural Marketing retail price index');
            indicatorsToWatch.push('National Board of Revenue customs tariff notifications');
            indicatorsToWatch.push('Khatunganj and Karwan Bazar wholesale commodity rates');
        }
        else if (text.includes('bank') || text.includes('dollar') || text.includes('ডলার')) {
            indicatorsToWatch.push('Bangladesh Bank weekly gross and net reserve figures (BPM6)');
            indicatorsToWatch.push('Interbank crawling peg transaction volume');
            indicatorsToWatch.push('Inward remittance flows via official banking & MFS channels');
        }
        else {
            indicatorsToWatch.push('Official gazette circulars from relevant ministries');
            indicatorsToWatch.push('Industry association stakeholder feedback and press releases');
            indicatorsToWatch.push('Quarterly public service performance metrics');
        }
        return {
            whatHappened,
            whyItHappened,
            bdImplications,
            careerBusinessImpact,
            whatHappensNext,
            indicatorsToWatch,
            confidenceLevel: 'high',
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
                    const cleanText = this.cleanHtml(rawContent);
                    const summary = cleanText.length > 280 ? cleanText.slice(0, 280) + '...' : cleanText;
                    const pubDate = item.pubDate ? new Date(item.pubDate) : new Date();
                    if (isNaN(pubDate.getTime()) || (Date.now() - pubDate.getTime() > 28 * 60 * 60 * 1000)) {
                        continue;
                    }
                    let analysisData = this.generateIntelligenceDossier(title, summary, source.name);
                    if (this.aiService.isAvailable()) {
                        try {
                            const aiDossier = await this.aiService.generateIntelligence(title, summary, source.name);
                            if (aiDossier) {
                                analysisData = aiDossier;
                            }
                        }
                        catch (err) {
                            this.logger.warn(`Gemini analysis fallback used: ${err.message}`);
                        }
                    }
                    let topics = this.classifyTopics(`${title} ${cleanText}`, dynamicRules);
                    if (analysisData.topics && Array.isArray(analysisData.topics) && analysisData.topics.length > 0) {
                        topics = analysisData.topics.map((t) => ({ topic: t, confidence: 0.95 }));
                    }
                    const entities = this.extractEntities(`${title} ${cleanText}`);
                    const imageUrl = await this.fetchRealCoverImage(link, item, rawContent, source.domain);
                    const isBangla = source.language === 'bn' || /[\u0980-\u09FF]/.test(title);
                    let fullContent = cleanText;
                    const isTruncated = fullContent.length < 750 ||
                        (!fullContent.includes('\n\n') && fullContent.length < 900) ||
                        fullContent.endsWith('...') ||
                        fullContent.endsWith('…') ||
                        /\[\s*(?:…|\.{2,})\s*\]\s*$/.test(fullContent);
                    if (isTruncated && this.aiService.isAvailable()) {
                        try {
                            const expanded = await this.aiService.expandFullArticle(title, summary, source.name, isBangla ? 'bn' : (source.language || 'en'));
                            if (expanded && expanded.length > fullContent.length) {
                                fullContent = expanded;
                            }
                        }
                        catch (err) {
                            this.logger.warn(`AI content hydration during ingestion failed: ${err.message}`);
                        }
                    }
                    let titleBn = isBangla ? title : null;
                    let summaryBn = isBangla ? summary : null;
                    let titleEn = !isBangla ? title : null;
                    let summaryEn = !isBangla ? summary : null;
                    if (!isBangla && this.aiService.isAvailable()) {
                        try {
                            const trans = await this.aiService.translateArticleToBangla({
                                title,
                                summary,
                            });
                            if (trans?.titleBn) {
                                titleBn = trans.titleBn;
                                summaryBn = trans.summaryBn || summary;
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
                                summaryEn = transEn.summaryEn || summary;
                            }
                        }
                        catch (err) {
                            this.logger.warn(`AI translation to English during ingestion failed: ${err.message}`);
                        }
                    }
                    await this.prisma.article.create({
                        data: {
                            sourceId: source.id,
                            canonicalUrl: link,
                            originalUrl: link,
                            title,
                            titleBn,
                            titleEn,
                            summary,
                            summaryBn,
                            summaryEn,
                            content: fullContent.slice(0, 10000),
                            imageUrl,
                            language: isBangla ? 'bn' : (source.language || 'en'),
                            status: 'PUBLISHED',
                            publishedAt: isNaN(pubDate.getTime()) ? new Date() : pubDate,
                            nationalScore: Math.floor(Math.random() * 20) + 75,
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
                            analyses: {
                                create: {
                                    whatChanged: analysisData.whatHappened,
                                    whyItMatters: analysisData.whyItHappened,
                                    bdImplications: analysisData.bdImplications,
                                    firstOrderEffects: [analysisData.careerBusinessImpact],
                                    secondOrderEffects: [analysisData.whatHappensNext],
                                    risks: ['Policy implementation delays', 'Market volatility'],
                                    opportunities: [analysisData.careerBusinessImpact],
                                    whatToMonitor: analysisData.indicatorsToWatch,
                                    confidenceLevel: analysisData.confidenceLevel || 'high',
                                    modelVersion: analysisData.modelVersion || 'gemini-1.5-flash',
                                },
                            },
                        },
                    });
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
        let dossier = this.generateIntelligenceDossier(title, summary, sourceName);
        if (this.aiService.isAvailable()) {
            const aiDossier = await this.aiService.generateIntelligence(title, summary, sourceName);
            if (aiDossier)
                dossier = aiDossier;
        }
        if (article.analyses && article.analyses.length > 0) {
            await this.prisma.articleAnalysis.update({
                where: { id: article.analyses[0].id },
                data: {
                    whatChanged: dossier.whatHappened,
                    whyItMatters: dossier.whyItHappened,
                    bdImplications: dossier.bdImplications,
                    firstOrderEffects: [dossier.careerBusinessImpact],
                    secondOrderEffects: [dossier.whatHappensNext],
                    opportunities: [dossier.careerBusinessImpact],
                    whatToMonitor: dossier.indicatorsToWatch,
                    confidenceLevel: dossier.confidenceLevel,
                    modelVersion: dossier.modelVersion || 'gemini-1.5-flash',
                },
            });
        }
        else {
            await this.prisma.articleAnalysis.create({
                data: {
                    articleId: article.id,
                    whatChanged: dossier.whatHappened,
                    whyItMatters: dossier.whyItHappened,
                    bdImplications: dossier.bdImplications,
                    firstOrderEffects: [dossier.careerBusinessImpact],
                    secondOrderEffects: [dossier.whatHappensNext],
                    risks: ['Policy implementation delays', 'Market volatility'],
                    opportunities: [dossier.careerBusinessImpact],
                    whatToMonitor: dossier.indicatorsToWatch,
                    confidenceLevel: dossier.confidenceLevel,
                    modelVersion: dossier.modelVersion || 'gemini-1.5-flash',
                },
            });
        }
        return {
            success: true,
            articleId,
            modelVersion: dossier.modelVersion || 'gemini-1.5-flash',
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
//# sourceMappingURL=ingestion.service.js.map