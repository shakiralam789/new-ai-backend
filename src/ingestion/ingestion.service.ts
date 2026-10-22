import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import Parser from 'rss-parser';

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

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    this.logger.log('🚀 Dynamic live news ingestion engine active.');
    // Check if initial ingestion or image backfill is needed
    setTimeout(async () => {
      try {
        const articleCount = await this.prisma.article.count();
        if (articleCount === 0) {
          this.logger.log('No articles in database. Triggering initial dynamic crawl from live RSS feeds...');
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
    const text = typeof str === 'string' ? str : (typeof str === 'object' ? JSON.stringify(str) : String(str));
    return text
      .replace(/<[^>]*>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#039;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Dynamic 6-Question Intelligence Generator based on article content
  private generateIntelligenceDossier(title: string, summary: string, sourceName: string) {
    const text = `${title} ${summary}`.toLowerCase();

    // 1. What Happened
    const whatHappened = summary.length > 25 ? summary : `${title}. Reported by ${sourceName}.`;

    // 2. Why It Happened (contextual driver)
    let whyItHappened = 'Driven by ongoing regulatory updates, market adjustments, and administrative decisions.';
    if (text.includes('price') || text.includes('inflation') || text.includes('cost') || text.includes('market')) {
      whyItHappened = 'Market price adjustments influenced by international commodity pricing, import tariffs, and domestic supply-chain logistics.';
    } else if (text.includes('bank') || text.includes('dollar') || text.includes('forex') || text.includes('remittance')) {
      whyItHappened = 'Central bank monetary governance and foreign exchange management aimed at liquidity and reserve balance.';
    } else if (text.includes('recruit') || text.includes('job') || text.includes('policy') || text.includes('ministry')) {
      whyItHappened = 'Government departmental administrative restructuring and public procurement policy enforcement.';
    } else if (text.includes('port') || text.includes('container') || text.includes('customs')) {
      whyItHappened = 'Supply chain throughput and digital clearing modernization across national commercial terminals.';
    }

    // 3. Why It Matters to Bangladesh
    let bdImplications = 'Directly impacts policy predictability, economic momentum, and public administrative integrity in Bangladesh.';
    if (text.includes('price') || text.includes('food') || text.includes('essential') || text.includes('inflation')) {
      bdImplications = 'Directly affects household consumer budgets, cost-of-living thresholds, and industrial raw material input costs across urban centers.';
    } else if (text.includes('bank') || text.includes('dollar') || text.includes('remittance') || text.includes('reserve')) {
      bdImplications = 'Crucial for preserving import Letter of Credit capacity, defending currency stability, and satisfying macroeconomic benchmarks.';
    } else if (text.includes('job') || text.includes('recruit') || text.includes('wage') || text.includes('staff')) {
      bdImplications = 'Shapes formal sector employment opportunities, government workforce delivery, and youth career mobility.';
    }

    // 4. Impact on Careers & Businesses
    let careerBusinessImpact = 'Businesses should review contract terms and staffing plans; professionals should monitor sector benchmarks.';
    if (text.includes('price') || text.includes('business') || text.includes('trader') || text.includes('market')) {
      careerBusinessImpact = 'Retailers, wholesalers, and commercial buyers face inventory cost fluctuations; corporate budgeting should build in price volatility cushions.';
    } else if (text.includes('bank') || text.includes('forex') || text.includes('export') || text.includes('it')) {
      careerBusinessImpact = 'Exporters and IT service freelancers benefit from transparent exchange rates; importers must plan for foreign currency payment schedules.';
    } else if (text.includes('recruit') || text.includes('job') || text.includes('outsourcing') || text.includes('service')) {
      careerBusinessImpact = 'Affects staffing agencies, public sector applicants, and service contractors; raises demand for certified professional skills.';
    }

    // 5. What Could Happen Next (Predictive Scenario)
    let whatHappensNext = 'Further administrative statements or policy circulars are expected within the next 30 to 60 days.';
    if (text.includes('price') || text.includes('market')) {
      whatHappensNext = 'District administrations and national consumer protection agencies will step up market monitoring; prices expected to stabilize as supply pipelines arrive.';
    } else if (text.includes('policy') || text.includes('court') || text.includes('ministry') || text.includes('bppa')) {
      whatHappensNext = 'Inter-ministerial consultations and legal framework amendments will decide final implementation guidelines.';
    } else if (text.includes('bank') || text.includes('reserve')) {
      whatHappensNext = 'Commercial banks will align lending and deposit spreads; central bank will publish updated weekly reserve bulletins.';
    }

    // 6. Indicators to Watch
    const indicatorsToWatch: string[] = [];
    if (text.includes('price') || text.includes('inflation')) {
      indicatorsToWatch.push('Department of Agricultural Marketing retail price index');
      indicatorsToWatch.push('National Board of Revenue customs tariff notifications');
      indicatorsToWatch.push('Khatunganj and Karwan Bazar wholesale commodity rates');
    } else if (text.includes('bank') || text.includes('dollar')) {
      indicatorsToWatch.push('Bangladesh Bank weekly gross and net reserve figures (BPM6)');
      indicatorsToWatch.push('Interbank crawling peg transaction volume');
      indicatorsToWatch.push('Inward remittance flows via official banking & MFS channels');
    } else {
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

  // Dynamic Topic Classification from real article text
  private classifyTopics(text: string): { topic: string; confidence: number }[] {
    const lower = text.toLowerCase();
    const matches: { topic: string; confidence: number }[] = [];

    const topicRules = [
      { slug: 'economy-inflation', keywords: ['inflation', 'price', 'cpi', 'cost', 'market', 'consumer', 'economy', 'economic', 'tax', 'nbr', 'khatunganj'] },
      { slug: 'banking-finance', keywords: ['bank', 'banking', 'bangladesh bank', 'loan', 'credit', 'interest', 'deposit', 'finance', 'liquidity', 'default'] },
      { slug: 'forex-remittance', keywords: ['forex', 'remittance', 'dollar', 'reserve', 'exchange rate', 'crawling peg', 'bdt', 'hundi'] },
      { slug: 'jobs-recruitment', keywords: ['recruit', 'job', 'recruitment', 'employment', 'salary', 'wage', 'outsourcing', 'bcs', 'hiring', 'service worker'] },
      { slug: 'politics-governance', keywords: ['ministry', 'government', 'division', 'interim', 'policy', 'minister', 'commission', 'police', 'court', 'bppa'] },
      { slug: 'software-engineering', keywords: ['software', 'developer', 'coding', 'basis', 'it export', 'web development', 'tech firm', 'cloud'] },
      { slug: 'ai-automation', keywords: ['ai', 'artificial intelligence', 'automation', 'machine learning', 'llm', 'generative'] },
      { slug: 'logistics-freight', keywords: ['port', 'chittagong', 'mongla', 'container', 'customs', 'cargo', 'shipping', 'freight', 'vessel'] },
      { slug: 'energy-fuel', keywords: ['energy', 'fuel', 'diesel', 'lng', 'gas', 'power', 'electricity', 'bpdb', 'bpc'] },
      { slug: 'food-agriculture', keywords: ['food', 'agriculture', 'rice', 'wheat', 'lentil', 'sugar', 'egg', 'chicken', 'farm', 'crop'] },
      { slug: 'healthcare', keywords: ['hospital', 'health', 'dengue', 'patient', 'medical', 'clinic', 'medicine'] },
      { slug: 'education', keywords: ['education', 'university', 'college', 'school', 'student', 'exam', 'ugc', 'curriculum'] },
      { slug: 'infrastructure', keywords: ['bridge', 'highway', 'metro', 'expressway', 'railway', 'road', 'terminal'] },
      { slug: 'global-affairs', keywords: ['india', 'pakistan', 'us', 'china', 'myanmar', 'rohingya', 'un', 'imf', 'world bank', 'geopolitics'] },
    ];

    for (const rule of topicRules) {
      let score = 0;
      for (const kw of rule.keywords) {
        if (lower.includes(kw)) {
          score += 1;
        }
      }
      if (score > 0) {
        const confidence = Math.min(0.65 + score * 0.1, 0.99);
        matches.push({ topic: rule.slug, confidence });
      }
    }

    if (matches.length === 0) {
      matches.push({ topic: 'politics-governance', confidence: 0.7 });
    }

    // Sort by confidence desc, take top 3
    return matches.sort((a, b) => b.confidence - a.confidence).slice(0, 3);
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

  private async fetchRealCoverImage(canonicalUrl: string, item: FeedItem, rawContent: string, domain: string): Promise<string | null> {
    // 1. Media RSS: mediaContent or mediaThumbnail
    if (item.mediaContent?.$?.url) return item.mediaContent.$.url;
    if (item.mediaThumbnail?.$?.url) return item.mediaThumbnail.$.url;
    if (Array.isArray(item.mediaContent) && item.mediaContent[0]?.$?.url) {
      return item.mediaContent[0].$.url;
    }

    // 2. Enclosure
    if (item.enclosure?.url) return item.enclosure.url;

    // 3. Extract real og:image / twitter:image from article source page
    try {
      const res = await fetch(canonicalUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const html = await res.text();
        const ogMatch =
          html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
          html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);

        if (ogMatch && ogMatch[1]) {
          let img = ogMatch[1].trim().replace(/&amp;/g, '&');
          if (img.startsWith('//')) img = 'https:' + img;
          else if (img.startsWith('/')) img = 'https://' + domain + img;

          if (img.startsWith('http://') || img.startsWith('https://')) {
            return img;
          }
        }
      }
    } catch {
      // Ignore timeout or fetch failure
    }

    // 4. <img> inside description or content:encoded
    const imgMatch = rawContent.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch && imgMatch[1]) {
      let url = imgMatch[1].trim().replace(/&amp;/g, '&');
      if (url.startsWith('//')) return `https:${url}`;
      if (url.startsWith('/')) {
        const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        return `https://${cleanDomain}${url}`;
      }
      if (url.startsWith('http://') || url.startsWith('https://')) return url;
    }

    return null;
  }

  async backfillMissingImages() {
    // Only fetch real images for articles that don't have one
    const articlesWithoutImages = await this.prisma.article.findMany({
      where: { imageUrl: null },
      include: { source: true },
      take: 50,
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
  }> {
    const sources = await this.prisma.newsSource.findMany({
      where: {
        isEnabled: true,
        ingestionMethod: 'RSS',
        feedUrl: { not: null },
      },
    });

    let newArticlesIngested = 0;

    for (const source of sources) {
      if (!source.feedUrl) continue;
      this.logger.log(`Fetching live feed from ${source.name} (${source.feedUrl})...`);

      try {
        const feed = await this.parser.parseURL(source.feedUrl);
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
          const cleanText = this.cleanHtml(rawContent);
          const summary = cleanText.length > 280 ? cleanText.slice(0, 280) + '...' : cleanText;
          const pubDate = item.pubDate ? new Date(item.pubDate) : new Date();

          // Generate dynamic intelligence dossier
          const analysisData = this.generateIntelligenceDossier(title, summary, source.name);
          const topics = this.classifyTopics(`${title} ${cleanText}`);
          const entities = this.extractEntities(`${title} ${cleanText}`);
          // Fetch real news cover image directly from article source page
          const imageUrl = await this.fetchRealCoverImage(link, item, rawContent, source.domain);

          // Insert real live article
          await this.prisma.article.create({
            data: {
              sourceId: source.id,
              canonicalUrl: link,
              originalUrl: link,
              title,
              summary,
              content: cleanText.slice(0, 4000),
              imageUrl,
              language: source.language || 'en',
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
                  confidenceLevel: 'high',
                },
              },
            },
          });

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
}
