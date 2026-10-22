import { IndicatorsService, IndicatorDto } from './indicators.service.js';
export declare class IndicatorsController {
    private readonly indicatorsService;
    constructor(indicatorsService: IndicatorsService);
    getIndicators(): Promise<{
        data: IndicatorDto[];
    }>;
}
