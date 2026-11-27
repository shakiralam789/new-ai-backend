import { Controller, Get, Patch, Body, Query, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AiAnalyticsService } from './ai-analytics.service.js';
import type { AdminAnalyticsFilter } from './ai-analytics.service.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';

@ApiTags('Admin AI Usage & Cost Analytics')
@ApiBearerAuth()
@Roles('ADMIN')
@RequirePermissions('manage_ai')
@Controller('api/v1/admin/ai-analytics')
export class AiAnalyticsController {
  constructor(private readonly analyticsService: AiAnalyticsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get overall AI usage, token consumption, and cost overview' })
  async getOverview(@Query() query: Record<string, any>) {
    return this.analyticsService.getOverview(query as AdminAnalyticsFilter);
  }

  @Get('breakdown')
  @ApiOperation({ summary: 'Get AI usage breakdown by provider, model, and operation' })
  async getBreakdown(@Query() query: Record<string, any>) {
    return this.analyticsService.getBreakdown(query as AdminAnalyticsFilter);
  }

  @Get('logs')
  @ApiOperation({ summary: 'Get individual AI request logs with filters and pagination' })
  async getLogs(@Query() query: Record<string, any>) {
    return this.analyticsService.getLogs(query as AdminAnalyticsFilter);
  }

  @Get('timeseries')
  @ApiOperation({ summary: 'Get daily token and cost timeseries for charts' })
  async getTimeseries(@Query() query: Record<string, any>) {
    return this.analyticsService.getTimeseries(query as AdminAnalyticsFilter);
  }

  @Get('users')
  @ApiOperation({ summary: 'Get user-level AI usage metrics' })
  async getUserUsage(@Query() query: Record<string, any>) {
    return this.analyticsService.getUserUsage(query as AdminAnalyticsFilter);
  }

  @Get('alerts')
  @ApiOperation({ summary: 'Get AI budget and alert configurations' })
  async getAlerts() {
    return this.analyticsService.getAlerts();
  }

  @Patch('alerts')
  @ApiOperation({ summary: 'Update AI budget and alert thresholds' })
  async updateAlerts(
    @Body()
    body: {
      dailySpendLimitUsd?: number;
      monthlySpendLimitUsd?: number;
      minCacheHitRatePct?: number;
      errorRateThresholdPct?: number;
      alertsEnabled?: boolean;
    },
  ) {
    return this.analyticsService.updateAlerts(body);
  }

  @Get('pricing')
  @ApiOperation({ summary: 'Get model pricing configurations' })
  async getPricing() {
    return this.analyticsService.getPricing();
  }

  @Patch('pricing/:id')
  @ApiOperation({ summary: 'Update model pricing per million tokens' })
  async updatePricing(
    @Param('id') id: string,
    @Body() body: { inputPricePerM: number; outputPricePerM: number },
  ) {
    return this.analyticsService.updatePricing(id, body.inputPricePerM, body.outputPricePerM);
  }
}
