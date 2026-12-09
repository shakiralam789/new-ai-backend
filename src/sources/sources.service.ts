import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { SourceCategory } from '@prisma/client';
import { DEFAULT_NEWS_SOURCES } from './default-sources.js';

@Injectable()
export class SourcesService implements OnModuleInit {
  private readonly logger = new Logger(SourcesService.name);
  private seedingPromise: Promise<void> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.seedInitialIfNeeded();
  }

  /**
   * Automatically seed default news sources if the table is empty
   */
  async seedInitialIfNeeded(): Promise<void> {
    if (this.seedingPromise) {
      return this.seedingPromise;
    }

    this.seedingPromise = (async () => {
      try {
        const count = await this.prisma.newsSource.count();
        if (count > 0) return;

        this.logger.log('Seeding default news sources...');
        for (const source of DEFAULT_NEWS_SOURCES) {
          await this.prisma.newsSource.upsert({
            where: { domain: source.domain },
            create: source as any,
            update: {},
          });
        }
        this.logger.log(`Seeded ${DEFAULT_NEWS_SOURCES.length} default news sources.`);
      } catch (err: any) {
        this.logger.warn(`Failed to auto-seed news sources: ${err.message}`);
      } finally {
        this.seedingPromise = null;
      }
    })();

    return this.seedingPromise;
  }

  async findAll(params?: { enabled?: boolean; category?: string }) {
    await this.seedInitialIfNeeded();
    const where: Record<string, unknown> = {};
    if (params?.enabled !== undefined) where.isEnabled = params.enabled;
    if (params?.category) where.category = params.category;

    return this.prisma.newsSource.findMany({
      where,
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    const source = await this.prisma.newsSource.findUnique({ where: { id } });
    if (!source) throw new NotFoundException('Source not found');
    return source;
  }

  async create(data: {
    name: string;
    domain: string;
    feedUrl: string;
    category?: string;
    language?: string;
    reliabilityRating?: number;
    fetchIntervalMins?: number;
    isEnabled?: boolean;
  }) {
    return this.prisma.newsSource.create({
      data: {
        name: data.name.trim(),
        domain: data.domain.trim(),
        feedUrl: data.feedUrl.trim(),
        ingestionMethod: 'RSS',
        category: (data.category as any) || 'NEWSPAPER',
        language: data.language || 'bn',
        reliabilityRating: data.reliabilityRating || 85,
        fetchIntervalMins: data.fetchIntervalMins || 30,
        isEnabled: data.isEnabled ?? true,
      },
    });
  }

  async update(
    id: string,
    data: {
      name?: string;
      domain?: string;
      feedUrl?: string;
      category?: SourceCategory;
      language?: string;
      reliabilityRating?: number;
      fetchIntervalMins?: number;
      isEnabled?: boolean;
    },
  ) {
    await this.findById(id);
    const { name, domain, feedUrl, category, language, reliabilityRating, fetchIntervalMins, isEnabled } = data;
    return this.prisma.newsSource.update({
      where: { id },
      data: {
        name: name?.trim(),
        domain: domain?.trim(),
        feedUrl: feedUrl?.trim(),
        category,
        language,
        reliabilityRating,
        fetchIntervalMins,
        isEnabled,
      },
    });
  }

  async delete(id: string) {
    await this.findById(id);
    return this.prisma.newsSource.delete({
      where: { id },
    });
  }

  async getSourceHealth() {
    const sources = await this.prisma.newsSource.findMany({
      where: { isEnabled: true },
      select: {
        id: true,
        name: true,
        domain: true,
        lastFetchAt: true,
        lastFetchError: true,
        fetchIntervalMins: true,
      },
    });

    return sources.map((s) => ({
      ...s,
      isStale: s.lastFetchAt
        ? Date.now() - s.lastFetchAt.getTime() > s.fetchIntervalMins * 60 * 1000 * 2
        : true,
      hasError: !!s.lastFetchError,
    }));
  }
}
