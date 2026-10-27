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
let SourcesService = class SourcesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(params) {
        const where = {};
        if (params?.enabled !== undefined)
            where.isEnabled = params.enabled;
        if (params?.category)
            where.category = params.category;
        return this.prisma.newsSource.findMany({
            where,
            orderBy: { name: 'asc' },
        });
    }
    async findById(id) {
        const source = await this.prisma.newsSource.findUnique({ where: { id } });
        if (!source)
            throw new NotFoundException('Source not found');
        return source;
    }
    async create(data) {
        return this.prisma.newsSource.create({
            data: {
                name: data.name.trim(),
                domain: data.domain.trim(),
                feedUrl: data.feedUrl.trim(),
                ingestionMethod: 'RSS',
                category: data.category || 'NEWSPAPER',
                language: data.language || 'bn',
                reliabilityRating: data.reliabilityRating || 85,
                fetchIntervalMins: data.fetchIntervalMins || 30,
                isEnabled: data.isEnabled ?? true,
            },
        });
    }
    async update(id, data) {
        await this.findById(id);
        return this.prisma.newsSource.update({
            where: { id },
            data,
        });
    }
    async delete(id) {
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
};
SourcesService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], SourcesService);
export { SourcesService };
//# sourceMappingURL=sources.service.js.map