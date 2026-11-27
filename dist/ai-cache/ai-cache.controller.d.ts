import { AiCacheService } from './ai-cache.service.js';
export declare class AiCacheController {
    private readonly cacheService;
    constructor(cacheService: AiCacheService);
    getMetrics(): Promise<import("./ai-cache.service.js").AiCacheMetrics>;
    invalidateTag(tag: string): Promise<{
        success: boolean;
        invalidatedCount: number;
    }>;
    resetMetrics(): Promise<{
        success: boolean;
        message: string;
    }>;
}
