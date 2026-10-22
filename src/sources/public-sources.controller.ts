import { Controller, Get } from '@nestjs/common';
import { SourcesService } from './sources.service.js';
import { Public } from '../common/decorators/public.decorator.js';

@Controller('api/v1/sources')
export class PublicSourcesController {
  constructor(private readonly sourcesService: SourcesService) {}

  @Public()
  @Get()
  async getPublicSources() {
    return this.sourcesService.findAll({ enabled: true });
  }
}
