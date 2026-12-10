import { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
export interface CacheOptions {
    ttlSeconds?: number;
    tags?: string[];
    lockWaitMs?: number;
    lockTtlSeconds?: number;
    onHit?: (latencyMs: number) => void;
    onMiss?: (aiDurationMs: number, result: any) => void;
}
export interface AiCacheMetrics {
    totalRequests: number;
    cacheHits: number;
    cacheMisses: number;
    dedupedRequests: number;
    hitRatePercent: number;
    estimatedCostSavedUsd: number;
    estimatedTokensSaved: number;
    avgCacheLatencyMs: number;
    avgAiLatencyMs: number;
}
export declare class AiCacheService implements OnModuleDestroy {
    private readonly config;
    private readonly logger;
    private redis;
    private readonly defaultTtl;
    private isConnected;
    private inFlightMap;
    constructor(config: ConfigService);
    private initRedis;
    onModuleDestroy(): void;
    generateKey(operation: string, params: {
        model?: string;
        version?: string;
        targetLang?: string;
        sourceContent: any;
    }): string;
    private canonicalize;
    getOrSet<T>(key: string, loader: () => Promise<T | null>, options?: CacheOptions): Promise<T | null>;
    private notifyHit;
    invalidateTag(tag: string): Promise<number>;
    delete(key: string): Promise<void>;
    private recordHit;
    private recordMiss;
    private recordDedup;
    getMetrics(): Promise<AiCacheMetrics>;
    resetMetrics(): Promise<void>;
}
