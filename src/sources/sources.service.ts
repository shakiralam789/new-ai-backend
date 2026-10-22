import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class SourcesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(params?: { enabled?: boolean; category?: string }) {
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

  async update(id: string, data: Record<string, unknown>) {
    await this.findById(id);
    return this.prisma.newsSource.update({
      where: { id },
      data,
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
