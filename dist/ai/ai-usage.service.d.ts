import { OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiRequestStatus, AiCacheStatus } from '@prisma/client';
export interface RecordAiLogParams {
    provider?: string;
    model: string;
    operation: string;
    callingModule?: string;
    userId?: string | null;
    status: AiRequestStatus;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    responseTimeMs: number;
    cacheStatus: AiCacheStatus;
    actualApiCalled: boolean;
    errorMessage?: string | null;
    metadata?: any;
}
export declare class AiUsageService implements OnModuleInit {
    private readonly prisma;
    private readonly logger;
    private pricingMap;
    constructor(prisma: PrismaService);
    onModuleInit(): Promise<void>;
    private initDefaultPricings;
    loadPricings(): Promise<void>;
    calculateCost(model: string, inputTokens: number, outputTokens: number): number;
    recordRequest(params: RecordAiLogParams): Promise<void>;
}
