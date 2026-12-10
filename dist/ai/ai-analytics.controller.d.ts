import { AiAnalyticsService } from './ai-analytics.service.js';
import { UpdateAiAlertsDto, UpdateAiPricingDto } from './dto/ai-analytics.dto.js';
export declare class AiAnalyticsController {
    private readonly analyticsService;
    constructor(analyticsService: AiAnalyticsService);
    getOverview(query: Record<string, any>): Promise<{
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
    getBreakdown(query: Record<string, any>): Promise<{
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
    getLogs(query: Record<string, any>): Promise<{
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
    getTimeseries(query: Record<string, any>): Promise<{
        date: string;
        requests: number;
        actualCalls: number;
        cacheHits: number;
        totalTokens: number;
        estimatedCost: number;
    }[]>;
    getUserUsage(query: Record<string, any>): Promise<{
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
    updateAlerts(body: UpdateAiAlertsDto): Promise<{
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
    updatePricing(id: string, body: UpdateAiPricingDto): Promise<{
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
