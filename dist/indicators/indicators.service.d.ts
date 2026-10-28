import { OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
export interface IndicatorDto {
    slug: string;
    name: string;
    nameBn?: string | null;
    unit: string;
    category: string;
    source: string;
    sourceUrl?: string;
    methodology?: string | null;
    currentValue: number;
    displayValue: string;
    previousValue?: number | null;
    changeText: string;
    isUp: boolean;
    trend: 'good' | 'warning' | 'neutral';
    referencePeriod: string;
    note: string;
    isAutomated?: boolean;
    lastSyncedAt?: string;
}
export declare class IndicatorsService implements OnModuleInit {
    private readonly prisma;
    private readonly logger;
    private lastSyncTime;
    private isSyncing;
    constructor(prisma: PrismaService);
    onModuleInit(): Promise<void>;
    ensureBaseIndicators(): Promise<void>;
    private recordObservation;
    private syncUsdRate;
    private syncDsexIndex;
    private syncBbReserves;
    private syncBbRemittances;
    private syncBbCallMoney;
    private syncCpiInflation;
    syncAllTrustedIndicators(force?: boolean): Promise<{
        synced: number;
        timestamp: string;
        indicators: IndicatorDto[];
    }>;
    getLatestIndicators(): Promise<IndicatorDto[]>;
    updateIndicator(slug: string, data: {
        value?: number;
        previousValue?: number;
        referencePeriod?: string;
        interpretation?: string;
        unit?: string;
        name?: string;
    }): Promise<IndicatorDto[]>;
}
