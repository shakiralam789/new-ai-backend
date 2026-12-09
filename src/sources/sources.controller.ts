import { Controller, Get, Post, Patch, Delete, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SourcesService } from './sources.service.js';
import { Roles, RequirePermissions } from '../common/decorators/index.js';
import { CreateSourceDto, UpdateSourceDto } from './dto/sources.dto.js';

@ApiTags('Admin - Sources')
@ApiBearerAuth()
@Controller('api/v1/admin/sources')
export class SourcesController {
  constructor(private readonly sourcesService: SourcesService) {}

  @Get()
  @Roles('ADMIN', 'EDITOR')
  @RequirePermissions('manage_sources')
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

  @Post()
  @Roles('ADMIN')
  @RequirePermissions('manage_sources')
  @ApiOperation({ summary: 'Create new source' })
  async create(@Body() body: CreateSourceDto) {
    return this.sourcesService.create(body);
  }

  @Get('health')
  @Roles('ADMIN')
  @RequirePermissions('manage_sources')
  @ApiOperation({ summary: 'Get source ingestion health' })
  async getHealth() {
    return this.sourcesService.getSourceHealth();
  }

  @Get(':id')
  @Roles('ADMIN', 'EDITOR')
  @RequirePermissions('manage_sources')
  @ApiOperation({ summary: 'Get source by ID' })
  async findOne(@Param('id') id: string) {
    return this.sourcesService.findById(id);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @RequirePermissions('manage_sources')
  @ApiOperation({ summary: 'Update source settings' })
  async update(@Param('id') id: string, @Body() body: UpdateSourceDto) {
    return this.sourcesService.update(id, body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @RequirePermissions('manage_sources')
  @ApiOperation({ summary: 'Delete source' })
  async delete(@Param('id') id: string) {
    return this.sourcesService.delete(id);
  }
}
