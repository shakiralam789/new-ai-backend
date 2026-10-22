import { Controller, Get, Patch, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SourcesService } from './sources.service.js';
import { Roles } from '../common/decorators/index.js';

@ApiTags('Admin - Sources')
@ApiBearerAuth()
@Controller('api/v1/admin/sources')
export class SourcesController {
  constructor(private readonly sourcesService: SourcesService) {}

  @Get()
  @Roles('ADMIN', 'EDITOR')
  @ApiOperation({ summary: 'List all news sources' })
  async findAll(
    @Query('enabled') enabled?: string,
    @Query('category') category?: string,
  ) {
    return this.sourcesService.findAll({
      enabled: enabled !== undefined ? enabled === 'true' : undefined,
      category,
    });
  }

  @Get('health')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Get source ingestion health' })
  async getHealth() {
    return this.sourcesService.getSourceHealth();
  }

  @Get(':id')
  @Roles('ADMIN', 'EDITOR')
  @ApiOperation({ summary: 'Get source by ID' })
  async findOne(@Param('id') id: string) {
    return this.sourcesService.findById(id);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Update source settings' })
  async update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.sourcesService.update(id, body);
  }
}
