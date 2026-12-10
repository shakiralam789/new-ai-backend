var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var AiUsageService_1;
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
let AiUsageService = AiUsageService_1 = class AiUsageService {
    prisma;
    logger = new Logger(AiUsageService_1.name);
    pricingMap = new Map();
    constructor(prisma) {
        this.prisma = prisma;
    }
    async onModuleInit() {
        await this.initDefaultPricings();
        await this.loadPricings();
    }
    async initDefaultPricings() {
        const defaultPricings = [
            {
                provider: 'Google Gemini',
                model: 'gemini-3.1-flash-lite',
                inputPricePerM: 0.075,
                outputPricePerM: 0.30,
                description: 'Gemini 3.1 Flash-Lite: Low latency, high throughput tier',
            },
            {
                provider: 'Google Gemini',
                model: 'gemini-flash-latest',
                inputPricePerM: 0.075,
                outputPricePerM: 0.30,
                description: 'Gemini Flash Latest: Fast reasoning & summarization',
            },
            {
                provider: 'Google Gemini',
                model: 'gemini-3.8-flash',
                inputPricePerM: 0.075,
                outputPricePerM: 0.30,
                description: 'Gemini 3.8 Flash model benchmark',
            },
            {
                provider: 'Google Gemini',
                model: 'gemini-3.5-flash',
                inputPricePerM: 0.075,
                outputPricePerM: 0.30,
                description: 'Gemini 3.5 Flash standard tier',
            },
            {
                provider: 'Google Gemini',
                model: 'gemini-3.5-flash-lite',
                inputPricePerM: 0.075,
                outputPricePerM: 0.30,
                description: 'Gemini 3.5 Flash-Lite fast model',
            },
            {
                provider: 'OpenAI',
                model: 'gpt-4o-mini',
                inputPricePerM: 0.15,
                outputPricePerM: 0.60,
                description: 'OpenAI GPT-4o mini efficient model',
            },
            {
                provider: 'OpenAI',
                model: 'gpt-4o',
                inputPricePerM: 2.50,
                outputPricePerM: 10.00,
                description: 'OpenAI GPT-4o flagship model',
            },
        ];
        for (const p of defaultPricings) {
            try {
                await this.prisma.aiModelPricing.upsert({
                    where: { model: p.model },
                    create: p,
                    update: {},
                });
            }
            catch (err) {
                this.logger.warn(`Failed to seed pricing for ${p.model}: ${err.message}`);
            }
        }
        const alertExists = await this.prisma.aiAlertConfig.findFirst();
        if (!alertExists) {
            await this.prisma.aiAlertConfig.create({
                data: {
                    dailySpendLimitUsd: 5.0,
                    monthlySpendLimitUsd: 100.0,
                    minCacheHitRatePct: 50.0,
                    errorRateThresholdPct: 5.0,
                    alertsEnabled: true,
                },
            });
        }
    }
    async loadPricings() {
        try {
            const records = await this.prisma.aiModelPricing.findMany({ where: { isActive: true } });
            this.pricingMap.clear();
            for (const r of records) {
                this.pricingMap.set(r.model, {
                    inputPricePerM: r.inputPricePerM,
                    outputPricePerM: r.outputPricePerM,
                    provider: r.provider,
                });
            }
            this.logger.log(`Loaded ${records.length} AI model pricing profiles.`);
        }
        catch (err) {
            this.logger.error(`Error loading pricing profiles: ${err.message}`);
        }
    }
    calculateCost(model, inputTokens, outputTokens) {
        const pricing = this.pricingMap.get(model) || {
            inputPricePerM: 0.075,
            outputPricePerM: 0.30,
            provider: 'Google Gemini',
        };
        const inputCost = (inputTokens / 1_000_000) * pricing.inputPricePerM;
        const outputCost = (outputTokens / 1_000_000) * pricing.outputPricePerM;
        return parseFloat((inputCost + outputCost).toFixed(6));
    }
    async recordRequest(params) {
        try {
            const isCacheHit = params.cacheStatus === 'HIT' && !params.actualApiCalled;
            const model = isCacheHit ? 'cache' : params.model;
            const pricing = this.pricingMap.get(model);
            const provider = isCacheHit ? 'Cache' : params.provider || (pricing ? pricing.provider : 'Google Gemini');
            const estimatedCost = pricing ? this.calculateCost(model, params.inputTokens, params.outputTokens) : 0;
            await this.prisma.aiRequestLog.create({
                data: {
                    provider,
                    model,
                    operation: params.operation,
                    callingModule: params.callingModule || 'ai.service',
                    userId: params.userId || null,
                    status: params.status,
                    inputTokens: params.inputTokens,
                    outputTokens: params.outputTokens,
                    totalTokens: params.totalTokens || params.inputTokens + params.outputTokens,
                    estimatedCost,
                    responseTimeMs: params.responseTimeMs,
                    cacheStatus: params.cacheStatus,
                    actualApiCalled: params.actualApiCalled,
                    errorMessage: params.errorMessage || null,
                    metadata: params.metadata || null,
                },
            });
        }
        catch (err) {
            this.logger.error(`Failed to record AI request log: ${err.message}`);
        }
    }
};
AiUsageService = AiUsageService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AiUsageService);
export { AiUsageService };
//# sourceMappingURL=ai-usage.service.js.map