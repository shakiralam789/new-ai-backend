import { Controller, Post, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IngestionService } from './ingestion.service.js';
import { Roles } from '../common/decorators/index.js';

@ApiTags('Admin - Ingestion')
@ApiBearerAuth()
@Controller('api/v1/admin/sources/ingest')
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) {}

  @Post()
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger live news crawl and dynamic intelligence analysis' })
  async triggerIngestion() {
    return this.ingestionService.ingestAllSources();
  }
}
