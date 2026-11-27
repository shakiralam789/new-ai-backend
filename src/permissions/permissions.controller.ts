import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PermissionsService } from './permissions.service.js';
import { Roles } from '../common/decorators/index.js';

@ApiTags('Permissions & Team')
@ApiBearerAuth()
@Controller('api/v1/admin/team')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  // ─── CUSTOM ROLE CRUD (SUPERADMIN) ──────────────────────────────────────────

  @Get('roles')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Get all custom roles with permissions & user counts' })
  async getCustomRoles() {
    return this.permissionsService.getAllCustomRoles();
  }

  @Get('permissions')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Get all available system permissions' })
  async getAvailablePermissions() {
    return this.permissionsService.getAvailablePermissions();
  }

  @Post('roles')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Create a new custom role' })
  async createCustomRole(
    @Body()
    body: {
      name: string;
      description?: string;
      permissions: string[];
    },
  ) {
    return this.permissionsService.createCustomRole(body);
  }

  @Patch('roles/:id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Update a custom role name, description, or permissions' })
  async updateCustomRole(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      permissions?: string[];
    },
  ) {
    return this.permissionsService.updateCustomRole(id, body);
  }

  @Delete('roles/:id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Delete a custom role' })
  async deleteCustomRole(@Param('id') id: string) {
    return this.permissionsService.deleteCustomRole(id);
  }

  // ─── TEAM MEMBERS (SUPERADMIN) ──────────────────────────────────────────────

  @Get('members')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: List all team members with assigned custom roles' })
  async getTeamMembers() {
    return this.permissionsService.getTeamMembers();
  }

  @Post('members')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Add/invite member and assign custom role' })
  async addTeamMember(
    @Body()
    body: {
      name: string;
      email: string;
      password?: string;
      customRoleId?: string;
      isSuperAdmin?: boolean;
    },
  ) {
    return this.permissionsService.addTeamMember(body);
  }

  @Patch('members/:id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Update team member custom role assignment or status' })
  async updateTeamMember(
    @Param('id') id: string,
    @Body()
    body: {
      customRoleId?: string | null;
      isSuperAdmin?: boolean;
      isActive?: boolean;
      name?: string;
    },
  ) {
    return this.permissionsService.updateTeamMember(id, body);
  }

  @Delete('members/:id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Demote/remove a team member' })
  async removeTeamMember(@Param('id') id: string) {
    return this.permissionsService.removeTeamMember(id);
  }
}
