var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsBoolean, IsNumber, IsOptional, Max, Min } from 'class-validator';
export class UpdateAiAlertsDto {
    dailySpendLimitUsd;
    monthlySpendLimitUsd;
    minCacheHitRatePct;
    errorRateThresholdPct;
    alertsEnabled;
}
__decorate([
    IsOptional(),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateAiAlertsDto.prototype, "dailySpendLimitUsd", void 0);
__decorate([
    IsOptional(),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateAiAlertsDto.prototype, "monthlySpendLimitUsd", void 0);
__decorate([
    IsOptional(),
    IsNumber(),
    Min(0),
    Max(100),
    __metadata("design:type", Number)
], UpdateAiAlertsDto.prototype, "minCacheHitRatePct", void 0);
__decorate([
    IsOptional(),
    IsNumber(),
    Min(0),
    Max(100),
    __metadata("design:type", Number)
], UpdateAiAlertsDto.prototype, "errorRateThresholdPct", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateAiAlertsDto.prototype, "alertsEnabled", void 0);
export class UpdateAiPricingDto {
    inputPricePerM;
    outputPricePerM;
}
__decorate([
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateAiPricingDto.prototype, "inputPricePerM", void 0);
__decorate([
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateAiPricingDto.prototype, "outputPricePerM", void 0);
//# sourceMappingURL=ai-analytics.dto.js.map