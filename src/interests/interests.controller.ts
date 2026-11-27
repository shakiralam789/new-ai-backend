import {
  Controller,
  Get,
  Put,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { InterestsService } from './interests.service.js';
import { IngestionService } from '../ingestion/ingestion.service.js';
import { CurrentUser, Public, Roles, RequirePermissions } from '../common/decorators/index.js';

@ApiTags('Interests')
@Controller('api/v1')
export class InterestsController {
  constructor(
    private readonly interestsService: InterestsService,
    private readonly ingestionService: IngestionService,
  ) {}

  @Public()
  @Get('interests/categories')
  @ApiOperation({ summary: 'Get all active interest categories' })
  async getCategories() {
    return this.interestsService.getAllCategories();
  }

  // ─── Super Admin Endpoints ───────────────────────────────────────────────

  @Get('admin/interests')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_interests')
  @ApiOperation({ summary: 'Admin: Get all interest categories with stats' })
  async getAdminCategories() {
    return this.interestsService.getAllAdminCategories();
  }

  @Post('admin/interests')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_interests')
  @ApiOperation({ summary: 'Admin: Create new interest category' })
  async createCategory(
    @Body()
    body: {
      nameEn: string;
      nameBn?: string;
      slug?: string;
      icon?: string;
      description?: string;
      keywords?: string[];
      negativeKeywords?: string[];
      sortOrder?: number;
      isActive?: boolean;
    },
  ) {
    const res = await this.interestsService.createCategory(body);
    this.ingestionService.clearRulesCache();
    return res;
  }

  @Patch('admin/interests/:id')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: Update existing interest category' })
  async updateCategory(
    @Param('id') id: string,
    @Body()
    body: {
      nameEn?: string;
      nameBn?: string;
      slug?: string;
      icon?: string;
      description?: string;
      keywords?: string[];
      negativeKeywords?: string[];
      sortOrder?: number;
      isActive?: boolean;
    },
  ) {
    const res = await this.interestsService.updateCategory(id, body);
    this.ingestionService.clearRulesCache();
    return res;
  }

  @Delete('admin/interests/:id')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: Delete interest category' })
  async deleteCategory(@Param('id') id: string) {
    const res = await this.interestsService.deleteCategory(id);
    this.ingestionService.clearRulesCache();
    return res;
  }

  @Post('admin/interests/reclassify')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: Reclassify recent articles using dynamic rules' })
  async reclassifyArticles() {
    return this.ingestionService.reclassifyArticles(300);
  }

  // ─── User Profile Endpoints ──────────────────────────────────────────────

  @Get('users/me/interests')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user interests' })
  async getMyInterests(@CurrentUser('id') userId: string) {
    return this.interestsService.getUserInterests(userId);
  }

  @Put('users/me/interests')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set user interests (replaces all)' })
  async setMyInterests(
    @CurrentUser('id') userId: string,
    @Body() body: { categoryIds: string[] },
  ) {
    return this.interestsService.setUserInterests(userId, body.categoryIds);
  }

  @Post('users/me/interests/reset')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reset all learned and selected interests' })
  async resetMyInterests(@CurrentUser('id') userId: string) {
    return this.interestsService.resetUserInterests(userId);
  }
}
