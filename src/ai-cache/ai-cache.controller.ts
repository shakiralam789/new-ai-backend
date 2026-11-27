import { Controller, Get, Post, Delete, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AiCacheService } from './ai-cache.service.js';
import { Public } from '../common/decorators/public.decorator.js';

@ApiTags('AI Caching & Analytics')
@Controller('api/v1/ai/cache')
export class AiCacheController {
  constructor(private readonly cacheService: AiCacheService) {}

  @Public()
  @Get('metrics')
  @ApiOperation({ summary: 'Get AI caching metrics, hit rates, and estimated cost savings' })
  @ApiResponse({ status: 200, description: 'AI cache metrics retrieved successfully' })
  async getMetrics() {
    return this.cacheService.getMetrics();
  }

  @Public()
  @Delete('tags/:tag')
  @ApiOperation({ summary: 'Invalidate cached AI results for a specific tag' })
  async invalidateTag(@Param('tag') tag: string) {
    const deletedCount = await this.cacheService.invalidateTag(tag);
    return { success: true, invalidatedCount: deletedCount };
  }

  @Public()
  @Post('reset-metrics')
  @ApiOperation({ summary: 'Reset AI cache metrics counters' })
  async resetMetrics() {
    await this.cacheService.resetMetrics();
    return { success: true, message: 'Metrics reset successfully' };
  }
}
