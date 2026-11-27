import { Controller, Post, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IngestionService } from './ingestion.service.js';
import { Roles, RequirePermissions } from '../common/decorators/index.js';

@ApiTags('Admin - Ingestion')
@ApiBearerAuth()
@Controller('api/v1/admin/sources/ingest')
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) {}

  @Post()
  @Roles('ADMIN')
  @RequirePermissions('trigger_crawl')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger live news crawl and dynamic intelligence analysis' })
  async triggerIngestion() {
    return this.ingestionService.ingestAllSources();
  }

  @Post('analyze/:articleId')
  @Roles('ADMIN')
  @RequirePermissions('trigger_crawl')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger AI intelligence analysis for a specific article' })
  async reanalyzeArticle(@Param('articleId') articleId: string) {
    return this.ingestionService.reanalyzeArticleWithAi(articleId);
  }
}

