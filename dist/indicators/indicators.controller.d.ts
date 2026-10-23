import { IndicatorsService, IndicatorDto } from './indicators.service.js';
export declare class IndicatorsController {
    private readonly indicatorsService;
    constructor(indicatorsService: IndicatorsService);
    getIndicators(): Promise<{
        data: IndicatorDto[];
    }>;
    updateIndicator(slug: string, body: {
        value?: number;
        previousValue?: number;
        referencePeriod?: string;
        interpretation?: string;
        unit?: string;
        name?: string;
    }): Promise<IndicatorDto[]>;
}
