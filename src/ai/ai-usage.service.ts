import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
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

@Injectable()
export class AiUsageService implements OnModuleInit {
  private readonly logger = new Logger(AiUsageService.name);

  // Cached pricing map: model -> { inputPricePerM, outputPricePerM, provider }
  private pricingMap = new Map<string, { inputPricePerM: number; outputPricePerM: number; provider: string }>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.initDefaultPricings();
    await this.loadPricings();
  }

  /**
   * Initializes default model pricing tables (Gemini & OpenAI benchmarks)
   */
  private async initDefaultPricings() {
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
      } catch (err: any) {
        this.logger.warn(`Failed to seed pricing for ${p.model}: ${err.message}`);
      }
    }

    // Ensure default alert configuration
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
    } catch (err: any) {
      this.logger.error(`Error loading pricing profiles: ${err.message}`);
    }
  }

  /**
   * Calculates estimated cost in USD based on input & output token counts and active pricing table.
   */
  calculateCost(model: string, inputTokens: number, outputTokens: number): number {
    const pricing = this.pricingMap.get(model) || {
      inputPricePerM: 0.075,
      outputPricePerM: 0.30,
      provider: 'Google Gemini',
    };
    const inputCost = (inputTokens / 1_000_000) * pricing.inputPricePerM;
    const outputCost = (outputTokens / 1_000_000) * pricing.outputPricePerM;
    return parseFloat((inputCost + outputCost).toFixed(6));
  }

  /**
   * Centrally records an AI request log entry into PostgreSQL.
   */
  async recordRequest(params: RecordAiLogParams): Promise<void> {
    try {
      // A cache hit calls no model, so it is logged under the cache rather than under a
      // Gemini model name (callers used to pass a hard-coded model here).
      const isCacheHit = params.cacheStatus === 'HIT' && !params.actualApiCalled;
      const model = isCacheHit ? 'cache' : params.model;
      const pricing = this.pricingMap.get(model);
      const provider = isCacheHit ? 'Cache' : params.provider || (pricing ? pricing.provider : 'Google Gemini');
      // Only priced models cost money; free fallbacks and cache hits are $0.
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
    } catch (err: any) {
      this.logger.error(`Failed to record AI request log: ${err.message}`);
    }
  }
}
