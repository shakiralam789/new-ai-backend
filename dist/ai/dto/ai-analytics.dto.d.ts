export declare class UpdateAiAlertsDto {
    dailySpendLimitUsd?: number;
    monthlySpendLimitUsd?: number;
    minCacheHitRatePct?: number;
    errorRateThresholdPct?: number;
    alertsEnabled?: boolean;
}
export declare class UpdateAiPricingDto {
    inputPricePerM: number;
    outputPricePerM: number;
}
