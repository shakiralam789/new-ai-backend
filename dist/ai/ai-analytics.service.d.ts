import { PrismaService } from '../prisma/prisma.service.js';
import { AiUsageService } from './ai-usage.service.js';
import { AiCacheService } from '../ai-cache/ai-cache.service.js';
export interface AdminAnalyticsFilter {
    range?: 'today' | 'yesterday' | 'last7days' | 'last30days' | 'thisMonth' | 'lastMonth' | 'custom';
    startDate?: string;
    endDate?: string;
    provider?: string;
    model?: string;
    operation?: string;
    userId?: string;
    status?: string;
    cacheStatus?: string;
    search?: string;
    page?: number;
    limit?: number;
}
export declare class AiAnalyticsService {
    private readonly prisma;
    private readonly usageService;
    private readonly cacheService;
    private readonly logger;
    constructor(prisma: PrismaService, usageService: AiUsageService, cacheService: AiCacheService);
    private getDateBounds;
    getOverview(filter: AdminAnalyticsFilter): Promise<{
        dateRange: {
            gte: Date;
            lte: Date;
            range: "today" | "yesterday" | "last7days" | "last30days" | "thisMonth" | "lastMonth" | "custom";
        };
        totalRequests: number;
        successfulRequests: number;
        failedRequests: number;
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        totalEstimatedCost: number;
        cacheHits: number;
        cacheMisses: number;
        cacheHitPercentage: number;
        callsAvoidedThroughCache: number;
        tokensSavedThroughCache: number;
        estimatedMoneySavedUsd: number;
        avgResponseTimeMs: number;
    }>;
    private estimateCacheSavings;
    getBreakdown(filter: AdminAnalyticsFilter): Promise<{
        provider: string;
        model: string;
        operation: string;
        requests: number;
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        estimatedCost: number;
        avgResponseTimeMs: number;
    }[]>;
    getLogs(filter: AdminAnalyticsFilter): Promise<{
        data: ({
            user: {
                name: string | null;
                email: string;
                id: string;
            } | null;
        } & {
            id: string;
            createdAt: Date;
            metadata: import("@prisma/client/runtime/client").JsonValue | null;
            userId: string | null;
            status: import("@prisma/client").$Enums.AiRequestStatus;
            model: string;
            provider: string;
            operation: string;
            callingModule: string;
            inputTokens: number;
            outputTokens: number;
            totalTokens: number;
            estimatedCost: number;
            responseTimeMs: number;
            cacheStatus: import("@prisma/client").$Enums.AiCacheStatus;
            actualApiCalled: boolean;
            errorMessage: string | null;
        })[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    getTimeseries(filter: AdminAnalyticsFilter): Promise<{
        date: string;
        requests: number;
        actualCalls: number;
        cacheHits: number;
        totalTokens: number;
        estimatedCost: number;
    }[]>;
    getUserUsage(filter: AdminAnalyticsFilter): Promise<{
        totalRequests: number;
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        estimatedCost: number;
        userId: string;
        name: string;
        email: string;
        role: import("@prisma/client").$Enums.UserRole;
    }[]>;
    getAlerts(): Promise<{
        config: {
            id: string;
            updatedAt: Date;
            dailySpendLimitUsd: number;
            monthlySpendLimitUsd: number;
            minCacheHitRatePct: number;
            errorRateThresholdPct: number;
            alertsEnabled: boolean;
        };
        currentSpendTodayUsd: number;
        currentSpendMonthUsd: number;
        errorRateTodayPct: number;
        cacheHitRateTodayPct: number;
        dailyThresholdExceeded: boolean;
        monthlyThresholdExceeded: boolean;
        errorRateExceeded: boolean;
        cacheHitRateLow: boolean;
        warnings: string[];
    }>;
    updateAlerts(data: {
        dailySpendLimitUsd?: number;
        monthlySpendLimitUsd?: number;
        minCacheHitRatePct?: number;
        errorRateThresholdPct?: number;
        alertsEnabled?: boolean;
    }): Promise<{
        id: string;
        updatedAt: Date;
        dailySpendLimitUsd: number;
        monthlySpendLimitUsd: number;
        minCacheHitRatePct: number;
        errorRateThresholdPct: number;
        alertsEnabled: boolean;
    }>;
    getPricing(): Promise<{
        id: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        model: string;
        provider: string;
        inputPricePerM: number;
        outputPricePerM: number;
    }[]>;
    updatePricing(id: string, inputPricePerM: number, outputPricePerM: number): Promise<{
        id: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        model: string;
        provider: string;
        inputPricePerM: number;
        outputPricePerM: number;
    }>;
}
