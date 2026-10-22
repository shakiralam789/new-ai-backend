import { Controller, Get } from '@nestjs/common';
import { IndicatorsService, IndicatorDto } from './indicators.service.js';
import { Public } from '../common/decorators/public.decorator.js';

@Controller('api/v1/indicators')
export class IndicatorsController {
  constructor(private readonly indicatorsService: IndicatorsService) {}

  @Public()
  @Get()
  async getIndicators(): Promise<{ data: IndicatorDto[] }> {
    const data = await this.indicatorsService.getLatestIndicators();
    return { data };
  }
}
