import { Controller, Get, Patch, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IndicatorsService, IndicatorDto } from './indicators.service.js';
import { Public, Roles } from '../common/decorators/index.js';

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

  @Patch('admin/indicators/:slug')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Update economic indicator value and source bulletin' })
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
