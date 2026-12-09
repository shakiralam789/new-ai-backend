import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProfessionsService } from './professions.service.js';
import { CurrentUser, Public, Roles, RequirePermissions } from '../common/decorators/index.js';
import {
  ApproveProfessionDto,
  CreateProfessionDto,
  SubmitCustomProfessionDto,
  UpdateProfessionDto,
} from './dto/professions.dto.js';

@ApiTags('Professions')
@Controller('api/v1')
export class ProfessionsController {
  constructor(private readonly professionsService: ProfessionsService) {}

  /**
   * Public: Retrieve all approved professions for dropdown/combobox
   */
  @Public()
  @Get('professions')
  @ApiOperation({ summary: 'Get all approved professions' })
  async getApprovedProfessions() {
    return this.professionsService.getApprovedProfessions();
  }

  /**
   * Authenticated user: Submit a custom profession during onboarding or profile editing
   */
  @Post('professions/custom')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'User: Submit a custom profession for review' })
  async submitCustomProfession(
    @Body() body: SubmitCustomProfessionDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.professionsService.submitCustomProfession(body.title, body.category, userId);
  }

  // ─── Super Admin Endpoints ───────────────────────────────────────────────

  @Get('admin/professions')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_professions')
  @ApiOperation({ summary: 'Admin: Get all professions with stats & filter' })
  async getAdminProfessions(
    @Query('status') status?: 'APPROVED' | 'PENDING' | 'REJECTED',
  ) {
    return this.professionsService.getAllProfessionsForAdmin(status);
  }

  @Post('admin/professions')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_professions')
  @ApiOperation({ summary: 'Admin: Create a new approved profession' })
  async createProfession(
    @Body() body: CreateProfessionDto,
  ) {
    return this.professionsService.createProfessionByAdmin(body.title, body.category);
  }

  @Patch('admin/professions/:id/approve')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_professions')
  @ApiOperation({ summary: 'Admin: Approve a pending profession' })
  async approveProfession(
    @Param('id') id: string,
    @Body() body?: ApproveProfessionDto,
  ) {
    return this.professionsService.approveProfession(id, body?.category);
  }

  @Patch('admin/professions/:id/reject')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_professions')
  @ApiOperation({ summary: 'Admin: Reject a pending profession' })
  async rejectProfession(@Param('id') id: string) {
    return this.professionsService.rejectProfession(id);
  }

  @Patch('admin/professions/:id')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_professions')
  @ApiOperation({ summary: 'Admin: Edit a profession' })
  async updateProfession(
    @Param('id') id: string,
    @Body() body: UpdateProfessionDto,
  ) {
    return this.professionsService.updateProfession(id, body.title, body.category);
  }

  @Delete('admin/professions/:id')
  @ApiBearerAuth()
  @Roles('ADMIN')
  @RequirePermissions('manage_professions')
  @ApiOperation({ summary: 'Admin: Delete a profession' })
  async deleteProfession(@Param('id') id: string) {
    return this.professionsService.deleteProfession(id);
  }
}
