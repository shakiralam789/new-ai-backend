import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IndicatorsService, IndicatorDto } from './indicators.service.js';
import { Public, Roles, RequirePermissions } from '../common/decorators/index.js';

@ApiTags('Economic Indicators')
@Controller('api/v1')
export class IndicatorsController {
  constructor(private readonly indicatorsService: IndicatorsService) {}

  @Public()
  @Get('indicators')
  @ApiOperation({ summary: 'Get current economic indicators' })
  async getIndicators(): Promise<{ data: IndicatorDto[] }> {
    const data = await this.indicatorsService.getLatestIndicators();
    return { data };
  }

  @Public()
  @Post('indicators/sync')
  @ApiOperation({ summary: 'Trigger dynamic synchronization from trusted sources (BB, DSE, BBS)' })
  async syncIndicators(): Promise<{
    synced: number;
    timestamp: string;
    indicators: IndicatorDto[];
  }> {
    return this.indicatorsService.syncAllTrustedIndicators(true);
  }

  @Post('admin/indicators/sync')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_indicators')
  @ApiOperation({ summary: 'Admin trigger to immediately refresh indicators from official sources' })
  async adminSyncIndicators(): Promise<{
    synced: number;
    timestamp: string;
    indicators: IndicatorDto[];
  }> {
    return this.indicatorsService.syncAllTrustedIndicators(true);
  }

  @Patch('admin/indicators/:slug')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_indicators')
  @ApiOperation({ summary: 'Update economic indicator value (manual emergency override)' })
  async updateIndicator(
    @Param('slug') slug: string,
    @Body()
    body: {
      value?: number;
      previousValue?: number;
      referencePeriod?: string;
      interpretation?: string;
      unit?: string;
      name?: string;
    },
  ) {
    return this.indicatorsService.updateIndicator(slug, body);
  }
}
