import { IsBoolean, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class UpdateAiAlertsDto {
  @IsOptional() @IsNumber() @Min(0)
  dailySpendLimitUsd?: number;

  @IsOptional() @IsNumber() @Min(0)
  monthlySpendLimitUsd?: number;

  @IsOptional() @IsNumber() @Min(0) @Max(100)
  minCacheHitRatePct?: number;

  @IsOptional() @IsNumber() @Min(0) @Max(100)
  errorRateThresholdPct?: number;

  @IsOptional() @IsBoolean()
  alertsEnabled?: boolean;
}

export class UpdateAiPricingDto {
  @IsNumber() @Min(0)
  inputPricePerM: number;

  @IsNumber() @Min(0)
  outputPricePerM: number;
}
