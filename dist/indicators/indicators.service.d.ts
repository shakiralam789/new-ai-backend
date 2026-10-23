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
}
export declare class IndicatorsService {
    private readonly prisma;
    private readonly logger;
    private lastForexSync;
    constructor(prisma: PrismaService);
    private syncLiveForex;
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
