import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { PermissionsService } from '../permissions/permissions.service.js';
import { CurrentUser, Public, Roles, RequirePermissions } from '../common/decorators/index.js';
import { UserRole } from '@prisma/client';
import { ChangePasswordDto } from './dto/change-password.dto.js';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('api/v1')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly permissionsService: PermissionsService,
  ) {}

  // ─── Current User Endpoints ───────────────────────────────────────────────

  @Get('users/me/profile')
  @ApiOperation({ summary: 'Get current user profile with dossier and interests' })
  async getMyProfile(@CurrentUser('id') userId: string) {
    return this.usersService.getUserProfile(userId);
  }

  @Patch('users/me/profile')
  @ApiOperation({ summary: 'Update current user profile and dossier' })
  async updateMyProfile(
    @CurrentUser('id') userId: string,
    @Body()
    body: {
      name?: string;
      profession?: string;
      industry?: string;
      company?: string;
      location?: string;
      bio?: string;
      avatarUrl?: string | null;
      coverUrl?: string | null;
    },
  ) {
    return this.usersService.updateProfile(userId, body);
  }

  @Post('users/me/upload')
  @ApiOperation({ summary: 'Upload avatar or cover image for current user' })
  async uploadMyImage(
    @CurrentUser('id') userId: string,
    @Body()
    body: {
      dataUrl: string;
      type: 'avatar' | 'cover';
    },
  ) {
    return this.usersService.saveUserImage(userId, body.dataUrl, body.type);
  }

  @Post('users/me/change-password')
  @ApiOperation({ summary: 'Change current user password' })
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() body: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(userId, body.currentPassword, body.newPassword);
  }

  // ─── Team Invitations for Current User ────────────────────────────────────

  @Get('users/me/team-invitations')
  @ApiOperation({ summary: 'Get pending team invitations for current user' })
  async getMyInvitations(
    @CurrentUser('id') userId: string,
    @CurrentUser('email') email: string,
  ) {
    return this.permissionsService.getPendingInvitationsForUser(email, userId);
  }

  @Post('users/me/team-invitations/:id/accept')
  @ApiOperation({ summary: 'Accept a pending team invitation' })
  async acceptMyInvitation(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    return this.permissionsService.acceptInvitation(id, userId);
  }

  @Post('users/me/team-invitations/:id/decline')
  @ApiOperation({ summary: 'Decline a pending team invitation' })
  async declineMyInvitation(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    return this.permissionsService.declineInvitation(id, userId);
  }

  @Get('users/me/preferences')
  @ApiOperation({ summary: 'Get current user preferences' })
  async getPreferences(@CurrentUser('id') userId: string) {
    return this.usersService.getPreferences(userId);
  }

  @Patch('users/me/preferences')
  @ApiOperation({ summary: 'Update user preferences' })
  async updatePreferences(
    @CurrentUser('id') userId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.usersService.updatePreferences(userId, body);
  }

  // ─── Public / Member Profile View ─────────────────────────────────────────

  @Public()
  @Get('users/profile/:id')
  @ApiOperation({ summary: 'Get user profile by ID' })
  async getUserProfile(@Param('id') id: string) {
    return this.usersService.getUserProfile(id);
  }

  // ─── Super Admin User Management ──────────────────────────────────────────

  @Get('admin/users')
  @Roles('ADMIN')
  @RequirePermissions('manage_users')
  @ApiOperation({ summary: 'Superadmin: Get all users with search, role filters, and stats' })
  async getAdminUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.usersService.findAllUsers({ search, role, limit, offset });
  }

  @Get('admin/users/:id')
  @Roles('ADMIN')
  @RequirePermissions('manage_users')
  @ApiOperation({ summary: 'Superadmin: Get detailed user profile' })
  async getAdminUserById(@Param('id') id: string) {
    return this.usersService.getUserProfile(id);
  }

  @Patch('admin/users/:id/role')
  @Roles('ADMIN')
  @RequirePermissions('manage_users')
  @ApiOperation({ summary: 'Role assignment is exclusively managed in /admin/team' })
  async updateRole(
    @Param('id') id: string,
    @Body('role') role: UserRole,
  ) {
    throw new BadRequestException(
      'Direct role assignment on general readers is disabled. Administrative roles must be assigned via Team Invitations or Direct Create in /admin/team.',
    );
  }

  @Patch('admin/users/:id/status')
  @Roles('ADMIN')
  @RequirePermissions('manage_users')
  @ApiOperation({ summary: 'Superadmin: Toggle active/suspended user status' })
  async updateStatus(
    @Param('id') id: string,
    @Body('isActive') isActive: boolean,
  ) {
    return this.usersService.updateUserStatus(id, isActive);
  }
}
