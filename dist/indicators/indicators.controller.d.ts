import { IndicatorsService, IndicatorDto } from './indicators.service.js';
import { UpdateIndicatorDto } from './dto/update-indicator.dto.js';
export declare class IndicatorsController {
    private readonly indicatorsService;
    constructor(indicatorsService: IndicatorsService);
    getIndicators(): Promise<{
        data: IndicatorDto[];
    }>;
    adminSyncIndicators(): Promise<{
        synced: number;
        timestamp: string;
        indicators: IndicatorDto[];
    }>;
    updateIndicator(slug: string, body: UpdateIndicatorDto): Promise<IndicatorDto[]>;
}
