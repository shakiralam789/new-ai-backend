var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var AiAnalyticsService_1;
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiUsageService } from './ai-usage.service.js';
import { AiCacheService } from '../ai-cache/ai-cache.service.js';
let AiAnalyticsService = AiAnalyticsService_1 = class AiAnalyticsService {
    prisma;
    usageService;
    cacheService;
    logger = new Logger(AiAnalyticsService_1.name);
    constructor(prisma, usageService, cacheService) {
        this.prisma = prisma;
        this.usageService = usageService;
        this.cacheService = cacheService;
    }
    getDateBounds(range, customStart, customEnd) {
        const now = new Date();
        const bstOffset = 6 * 60 * 60 * 1000;
        const bstNow = new Date(now.getTime() + bstOffset);
        const y = bstNow.getUTCFullYear();
        const m = bstNow.getUTCMonth();
        const d = bstNow.getUTCDate();
        if (range === 'yesterday') {
            const start = new Date(Date.UTC(y, m, d - 1, 0, 0, 0) - bstOffset);
            const end = new Date(Date.UTC(y, m, d - 1, 23, 59, 59, 999) - bstOffset);
            return { gte: start, lte: end };
        }
        if (range === 'last7days') {
            const start = new Date(Date.UTC(y, m, d - 6, 0, 0, 0) - bstOffset);
            const end = new Date(Date.UTC(y, m, d, 23, 59, 59, 999) - bstOffset);
            return { gte: start, lte: end };
        }
        if (range === 'last30days') {
            const start = new Date(Date.UTC(y, m, d - 29, 0, 0, 0) - bstOffset);
            const end = new Date(Date.UTC(y, m, d, 23, 59, 59, 999) - bstOffset);
            return { gte: start, lte: end };
        }
        if (range === 'thisMonth') {
            const start = new Date(Date.UTC(y, m, 1, 0, 0, 0) - bstOffset);
            const end = new Date(Date.UTC(y, m, d, 23, 59, 59, 999) - bstOffset);
            return { gte: start, lte: end };
        }
        if (range === 'lastMonth') {
            const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0) - bstOffset);
            const lastDayPrevMonth = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999) - bstOffset);
            return { gte: start, lte: lastDayPrevMonth };
        }
        if (range === 'custom' && customStart && customEnd) {
            const start = new Date(`${customStart.slice(0, 10)}T00:00:00.000+06:00`);
            const end = new Date(`${customEnd.slice(0, 10)}T23:59:59.999+06:00`);
            if (!isNaN(start.getTime()) && !isNaN(end.getTime()))
                return { gte: start, lte: end };
        }
        const start = new Date(Date.UTC(y, m, d, 0, 0, 0) - bstOffset);
        const end = new Date(Date.UTC(y, m, d, 23, 59, 59, 999) - bstOffset);
        return { gte: start, lte: end };
    }
    async getOverview(filter) {
        const { gte, lte } = this.getDateBounds(filter.range, filter.startDate, filter.endDate);
        const where = {
            createdAt: { gte, lte },
        };
        if (filter.provider)
            where.provider = filter.provider;
        if (filter.model)
            where.model = filter.model;
        if (filter.operation)
            where.operation = filter.operation;
        const [totalRequests, successRequests, failedRequests, tokenSums, latencyAvg, cacheStats] = await Promise.all([
            this.prisma.aiRequestLog.count({ where }),
            this.prisma.aiRequestLog.count({ where: { ...where, status: 'SUCCESS' } }),
            this.prisma.aiRequestLog.count({ where: { ...where, status: 'FAILED' } }),
            this.prisma.aiRequestLog.aggregate({
                where,
                _sum: {
                    inputTokens: true,
                    outputTokens: true,
                    totalTokens: true,
                    estimatedCost: true,
                },
            }),
            this.prisma.aiRequestLog.aggregate({
                where: { ...where, actualApiCalled: true },
                _avg: { responseTimeMs: true },
            }),
            this.prisma.aiRequestLog.groupBy({
                by: ['cacheStatus'],
                where,
                _count: { id: true },
            }),
        ]);
        const inputTokens = tokenSums._sum.inputTokens || 0;
        const outputTokens = tokenSums._sum.outputTokens || 0;
        const totalTokens = tokenSums._sum.totalTokens || 0;
        const totalEstimatedCost = tokenSums._sum.estimatedCost || 0;
        const avgResponseTimeMs = Math.round(latencyAvg._avg.responseTimeMs || 0);
        let cacheHits = 0;
        let cacheMisses = 0;
        for (const c of cacheStats) {
            if (c.cacheStatus === 'HIT')
                cacheHits = c._count.id;
            if (c.cacheStatus === 'MISS')
                cacheMisses = c._count.id;
        }
        const { tokensSaved: tokensSavedThroughCache, costSaved } = await this.estimateCacheSavings(where);
        const estimatedMoneySavedUsd = parseFloat(costSaved.toFixed(4));
        const totalCacheLookups = cacheHits + cacheMisses;
        const cacheHitPercentage = totalCacheLookups > 0 ? parseFloat(((cacheHits / totalCacheLookups) * 100).toFixed(1)) : 0;
        return {
            dateRange: { gte, lte, range: filter.range || 'today' },
            totalRequests,
            successfulRequests: successRequests,
            failedRequests: failedRequests,
            inputTokens,
            outputTokens,
            totalTokens,
            totalEstimatedCost: parseFloat(totalEstimatedCost.toFixed(4)),
            cacheHits,
            cacheMisses,
            cacheHitPercentage,
            callsAvoidedThroughCache: cacheHits,
            tokensSavedThroughCache,
            estimatedMoneySavedUsd,
            avgResponseTimeMs,
        };
    }
    async estimateCacheSavings(where) {
        const [hitsByOp, callsByOp] = await Promise.all([
            this.prisma.aiRequestLog.groupBy({
                by: ['operation'],
                where: { ...where, cacheStatus: 'HIT' },
                _count: { id: true },
            }),
            this.prisma.aiRequestLog.groupBy({
                by: ['operation'],
                where: { ...where, provider: 'Google Gemini', actualApiCalled: true, status: 'SUCCESS' },
                _avg: { totalTokens: true, estimatedCost: true },
            }),
        ]);
        const avg = new Map(callsByOp.map((c) => [c.operation, c._avg]));
        let tokensSaved = 0;
        let costSaved = 0;
        for (const h of hitsByOp) {
            const a = avg.get(h.operation);
            tokensSaved += Math.round(h._count.id * (a?.totalTokens ?? 0));
            costSaved += h._count.id * (a?.estimatedCost ?? 0);
        }
        return { tokensSaved, costSaved };
    }
    async getBreakdown(filter) {
        const { gte, lte } = this.getDateBounds(filter.range, filter.startDate, filter.endDate);
        const where = { createdAt: { gte, lte } };
        const grouped = await this.prisma.aiRequestLog.groupBy({
            by: ['provider', 'model', 'operation'],
            where,
            _count: { id: true },
            _sum: {
                inputTokens: true,
                outputTokens: true,
                totalTokens: true,
                estimatedCost: true,
            },
            _avg: {
                responseTimeMs: true,
            },
        });
        return grouped.map((item) => ({
            provider: item.provider,
            model: item.model,
            operation: item.operation,
            requests: item._count.id,
            inputTokens: item._sum.inputTokens || 0,
            outputTokens: item._sum.outputTokens || 0,
            totalTokens: item._sum.totalTokens || 0,
            estimatedCost: parseFloat((item._sum.estimatedCost || 0).toFixed(4)),
            avgResponseTimeMs: Math.round(item._avg.responseTimeMs || 0),
        })).sort((a, b) => b.requests - a.requests);
    }
    async getLogs(filter) {
        const { gte, lte } = this.getDateBounds(filter.range, filter.startDate, filter.endDate);
        const page = Math.max(1, filter.page || 1);
        const limit = Math.min(100, Math.max(1, filter.limit || 20));
        const skip = (page - 1) * limit;
        const where = { createdAt: { gte, lte } };
        if (filter.provider)
            where.provider = filter.provider;
        if (filter.model)
            where.model = filter.model;
        if (filter.operation)
            where.operation = filter.operation;
        if (filter.userId)
            where.userId = filter.userId;
        if (filter.status)
            where.status = filter.status;
        if (filter.cacheStatus)
            where.cacheStatus = filter.cacheStatus;
        if (filter.search) {
            where.OR = [
                { id: { contains: filter.search } },
                { operation: { contains: filter.search } },
                { model: { contains: filter.search } },
            ];
        }
        const [logs, total] = await Promise.all([
            this.prisma.aiRequestLog.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    user: {
                        select: { id: true, email: true, name: true },
                    },
                },
            }),
            this.prisma.aiRequestLog.count({ where }),
        ]);
        return {
            data: logs,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async getTimeseries(filter) {
        const { gte, lte } = this.getDateBounds(filter.range || 'last7days', filter.startDate, filter.endDate);
        const rows = await this.prisma.$queryRaw `
      SELECT to_char((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS date,
             count(*) AS requests,
             count(*) FILTER (WHERE cache_status <> 'HIT') AS actual_calls,
             count(*) FILTER (WHERE cache_status = 'HIT') AS cache_hits,
             sum(total_tokens) AS total_tokens,
             sum(estimated_cost) AS estimated_cost
      FROM ai_request_logs
      WHERE created_at >= ${gte} AND created_at <= ${lte}
      GROUP BY 1
      ORDER BY 1`;
        return rows.map((r) => ({
            date: r.date,
            requests: Number(r.requests),
            actualCalls: Number(r.actual_calls),
            cacheHits: Number(r.cache_hits),
            totalTokens: Number(r.total_tokens ?? 0),
            estimatedCost: parseFloat(Number(r.estimated_cost ?? 0).toFixed(4)),
        }));
    }
    async getUserUsage(filter) {
        const { gte, lte } = this.getDateBounds(filter.range, filter.startDate, filter.endDate);
        const allUsers = await this.prisma.user.findMany({
            select: { id: true, email: true, name: true, role: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
        });
        const grouped = await this.prisma.aiRequestLog.groupBy({
            by: ['userId'],
            where: { createdAt: { gte, lte }, userId: { not: null } },
            _count: { id: true },
            _sum: {
                inputTokens: true,
                outputTokens: true,
                totalTokens: true,
                estimatedCost: true,
            },
        });
        const usageMap = new Map(grouped.map((g) => [
            g.userId,
            {
                totalRequests: g._count.id,
                inputTokens: g._sum.inputTokens || 0,
                outputTokens: g._sum.outputTokens || 0,
                totalTokens: g._sum.totalTokens || 0,
                estimatedCost: parseFloat((g._sum.estimatedCost || 0).toFixed(4)),
            },
        ]));
        const result = allUsers.map((u) => {
            const usage = usageMap.get(u.id) || {
                totalRequests: 0,
                inputTokens: 0,
                outputTokens: 0,
                totalTokens: 0,
                estimatedCost: 0,
            };
            return {
                userId: u.id,
                name: u.name || 'Anonymous User',
                email: u.email,
                role: u.role,
                ...usage,
            };
        });
        return result.sort((a, b) => b.totalTokens - a.totalTokens);
    }
    async getAlerts() {
        let alertConfig = await this.prisma.aiAlertConfig.findFirst();
        if (!alertConfig) {
            alertConfig = await this.prisma.aiAlertConfig.create({
                data: {
                    dailySpendLimitUsd: 5.0,
                    monthlySpendLimitUsd: 100.0,
                    minCacheHitRatePct: 50.0,
                    errorRateThresholdPct: 5.0,
                    alertsEnabled: true,
                },
            });
        }
        const today = this.getDateBounds('today');
        const month = this.getDateBounds('thisMonth');
        const [todaySums, monthSums, todayByStatus, todayByCache] = await Promise.all([
            this.prisma.aiRequestLog.aggregate({ where: { createdAt: today }, _sum: { estimatedCost: true } }),
            this.prisma.aiRequestLog.aggregate({ where: { createdAt: month }, _sum: { estimatedCost: true } }),
            this.prisma.aiRequestLog.groupBy({
                by: ['status'],
                where: { createdAt: today, actualApiCalled: true },
                _count: { id: true },
            }),
            this.prisma.aiRequestLog.groupBy({ by: ['cacheStatus'], where: { createdAt: today }, _count: { id: true } }),
        ]);
        const todaySpend = todaySums._sum.estimatedCost || 0;
        const monthSpend = monthSums._sum.estimatedCost || 0;
        const apiCalls = todayByStatus.reduce((n, g) => n + g._count.id, 0);
        const apiFailures = todayByStatus.filter((g) => g.status !== 'SUCCESS').reduce((n, g) => n + g._count.id, 0);
        const errorRatePct = apiCalls > 0 ? (apiFailures / apiCalls) * 100 : 0;
        const hits = todayByCache.find((g) => g.cacheStatus === 'HIT')?._count.id ?? 0;
        const lookups = todayByCache.reduce((n, g) => n + g._count.id, 0);
        const cacheHitRatePct = lookups > 0 ? (hits / lookups) * 100 : 0;
        const on = alertConfig.alertsEnabled;
        const dailyThresholdExceeded = on && todaySpend >= alertConfig.dailySpendLimitUsd;
        const monthlyThresholdExceeded = on && monthSpend >= alertConfig.monthlySpendLimitUsd;
        const errorRateExceeded = on && apiCalls >= 20 && errorRatePct > alertConfig.errorRateThresholdPct;
        const cacheHitRateLow = on && lookups >= 50 && cacheHitRatePct < alertConfig.minCacheHitRatePct;
        const warnings = [];
        if (monthlyThresholdExceeded) {
            warnings.push(`This month's AI spending ($${monthSpend.toFixed(4)}) has reached the monthly limit of $${alertConfig.monthlySpendLimitUsd}.`);
        }
        if (errorRateExceeded) {
            warnings.push(`${errorRatePct.toFixed(1)}% of today's AI API calls failed (${apiFailures} of ${apiCalls}), above the ${alertConfig.errorRateThresholdPct}% threshold. Check the request logs for quota or rate-limit errors.`);
        }
        if (cacheHitRateLow) {
            warnings.push(`Today's cache hit rate is ${cacheHitRatePct.toFixed(1)}%, below the ${alertConfig.minCacheHitRatePct}% target.`);
        }
        return {
            config: alertConfig,
            currentSpendTodayUsd: parseFloat(todaySpend.toFixed(4)),
            currentSpendMonthUsd: parseFloat(monthSpend.toFixed(4)),
            errorRateTodayPct: parseFloat(errorRatePct.toFixed(1)),
            cacheHitRateTodayPct: parseFloat(cacheHitRatePct.toFixed(1)),
            dailyThresholdExceeded,
            monthlyThresholdExceeded,
            errorRateExceeded,
            cacheHitRateLow,
            warnings,
        };
    }
    async updateAlerts(data) {
        let alertConfig = await this.prisma.aiAlertConfig.findFirst();
        if (alertConfig) {
            return this.prisma.aiAlertConfig.update({
                where: { id: alertConfig.id },
                data,
            });
        }
        return this.prisma.aiAlertConfig.create({ data: data });
    }
    async getPricing() {
        return this.prisma.aiModelPricing.findMany({
            orderBy: { provider: 'asc' },
        });
    }
    async updatePricing(id, inputPricePerM, outputPricePerM) {
        const updated = await this.prisma.aiModelPricing.update({
            where: { id },
            data: { inputPricePerM, outputPricePerM },
        });
        await this.usageService.loadPricings();
        return updated;
    }
};
AiAnalyticsService = AiAnalyticsService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        AiUsageService,
        AiCacheService])
], AiAnalyticsService);
export { AiAnalyticsService };
//# sourceMappingURL=ai-analytics.service.js.map