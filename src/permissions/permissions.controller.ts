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
import { PermissionsService } from './permissions.service.js';
import { Roles, Public, CurrentUser } from '../common/decorators/index.js';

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

  // ─── TWO-WAY TEAM ONBOARDING: INVITATION & DIRECT CREATE ────────────────────

  @Get('search-users')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Dedicated API search registered users by email or name' })
  async searchUsers(@Query('search') search?: string, @Query('q') q?: string) {
    return this.permissionsService.searchUsersForInvite(search || q || '');
  }

  @Post('invite')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Method 1 - Invite existing user to join Admin Team' })
  async inviteExistingUser(
    @CurrentUser('id') inviterId: string,
    @Body() body: { email: string; customRoleId?: string },
  ) {
    return this.permissionsService.inviteExistingUser(inviterId, body);
  }

  @Post('direct-create')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Method 2 - Direct create brand new team member' })
  async directCreateTeamMember(
    @CurrentUser('id') inviterId: string,
    @Body()
    body: {
      name: string;
      email: string;
      customRoleId?: string;
    },
  ) {
    return this.permissionsService.directCreateTeamMember(inviterId, body);
  }

  @Get('invitations')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: List all pending and historical team invitations' })
  async getAllInvitations() {
    return this.permissionsService.getAllInvitations();
  }

  @Delete('invitations/:id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Revoke a pending team invitation' })
  async revokeInvitation(@Param('id') id: string) {
    return this.permissionsService.revokeInvitation(id);
  }

  @Post('invitations/:id/resend')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Superadmin: Resend a team invitation email' })
  async resendInvitation(@Param('id') id: string) {
    return this.permissionsService.resendInvitation(id);
  }

  @Public()
  @Get('invitations/token/:token')
  @ApiOperation({ summary: 'Public: Inspect invitation details for email acceptance link' })
  async getInvitationByToken(@Param('token') token: string) {
    return this.permissionsService.getInvitationByToken(token);
  }

  @Public()
  @Post('invitations/token/:token/set-password')
  @ApiOperation({ summary: 'Public: Set password for direct team onboarding' })
  async setPasswordForInvitation(
    @Param('token') token: string,
    @Body() body: { password: string },
  ) {
    return this.permissionsService.setPasswordForInvitation(token, body.password);
  }
}
