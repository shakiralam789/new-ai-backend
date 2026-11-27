import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiService } from './ai.service.js';
import { AiUsageService } from './ai-usage.service.js';
import { AiAnalyticsService } from './ai-analytics.service.js';
import { AiAnalyticsController } from './ai-analytics.controller.js';

@Module({
  imports: [ConfigModule],
  controllers: [AiAnalyticsController],
  providers: [AiService, AiUsageService, AiAnalyticsService],
  exports: [AiService, AiUsageService, AiAnalyticsService],
})
export class AiModule {}
