var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Controller, Get, Patch, Post, Body, Param, Query, BadRequestException, } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { PermissionsService } from '../permissions/permissions.service.js';
import { CurrentUser, Public, Roles, RequirePermissions } from '../common/decorators/index.js';
import { UserRole } from '@prisma/client';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { UpdatePreferencesDto, UpdateProfileDto, UpdateUserStatusDto, UploadImageDto, } from './dto/users.dto.js';
let UsersController = class UsersController {
    usersService;
    permissionsService;
    constructor(usersService, permissionsService) {
        this.usersService = usersService;
        this.permissionsService = permissionsService;
    }
    async getMyProfile(userId) {
        return this.usersService.getUserProfile(userId);
    }
    async updateMyProfile(userId, body) {
        return this.usersService.updateProfile(userId, body);
    }
    async uploadMyImage(userId, body) {
        return this.usersService.saveUserImage(userId, body.dataUrl, body.type);
    }
    async changePassword(userId, body) {
        return this.usersService.changePassword(userId, body.currentPassword, body.newPassword);
    }
    async getMyInvitations(userId, email) {
        return this.permissionsService.getPendingInvitationsForUser(email, userId);
    }
    async acceptMyInvitation(userId, id) {
        return this.permissionsService.acceptInvitation(id, userId);
    }
    async declineMyInvitation(userId, id) {
        return this.permissionsService.declineInvitation(id, userId);
    }
    async getPreferences(userId) {
        return this.usersService.getPreferences(userId);
    }
    async updatePreferences(userId, body) {
        return this.usersService.updatePreferences(userId, body);
    }
    async getUserProfile(id) {
        return this.usersService.getPublicProfile(id);
    }
    async getAdminUsers(search, role, limit, offset) {
        return this.usersService.findAllUsers({ search, role, limit, offset });
    }
    async getAdminUserById(id) {
        return this.usersService.getUserProfile(id);
    }
    async updateRole(id, role) {
        throw new BadRequestException('Direct role assignment on general readers is disabled. Administrative roles must be assigned via Team Invitations or Direct Create in /admin/team.');
    }
    async updateStatus(id, body) {
        return this.usersService.updateUserStatus(id, body.isActive);
    }
};
__decorate([
    Get('users/me/profile'),
    ApiOperation({ summary: 'Get current user profile with dossier and interests' }),
    __param(0, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getMyProfile", null);
__decorate([
    Patch('users/me/profile'),
    ApiOperation({ summary: 'Update current user profile and dossier' }),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateProfileDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateMyProfile", null);
__decorate([
    Post('users/me/upload'),
    ApiOperation({ summary: 'Upload avatar or cover image for current user' }),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UploadImageDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "uploadMyImage", null);
__decorate([
    Post('users/me/change-password'),
    ApiOperation({ summary: 'Change current user password' }),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ChangePasswordDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "changePassword", null);
__decorate([
    Get('users/me/team-invitations'),
    ApiOperation({ summary: 'Get pending team invitations for current user' }),
    __param(0, CurrentUser('id')),
    __param(1, CurrentUser('email')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getMyInvitations", null);
__decorate([
    Post('users/me/team-invitations/:id/accept'),
    ApiOperation({ summary: 'Accept a pending team invitation' }),
    __param(0, CurrentUser('id')),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "acceptMyInvitation", null);
__decorate([
    Post('users/me/team-invitations/:id/decline'),
    ApiOperation({ summary: 'Decline a pending team invitation' }),
    __param(0, CurrentUser('id')),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "declineMyInvitation", null);
__decorate([
    Get('users/me/preferences'),
    ApiOperation({ summary: 'Get current user preferences' }),
    __param(0, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getPreferences", null);
__decorate([
    Patch('users/me/preferences'),
    ApiOperation({ summary: 'Update user preferences' }),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdatePreferencesDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updatePreferences", null);
__decorate([
    Public(),
    Get('users/profile/:id'),
    ApiOperation({ summary: 'Get the public part of a user profile by ID' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getUserProfile", null);
__decorate([
    Get('admin/users'),
    Roles('ADMIN'),
    RequirePermissions('manage_users'),
    ApiOperation({ summary: 'Superadmin: Get all users with search, role filters, and stats' }),
    __param(0, Query('search')),
    __param(1, Query('role')),
    __param(2, Query('limit')),
    __param(3, Query('offset')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Number, Number]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getAdminUsers", null);
__decorate([
    Get('admin/users/:id'),
    Roles('ADMIN'),
    RequirePermissions('manage_users'),
    ApiOperation({ summary: 'Superadmin: Get detailed user profile' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getAdminUserById", null);
__decorate([
    Patch('admin/users/:id/role'),
    Roles('ADMIN'),
    RequirePermissions('manage_users'),
    ApiOperation({ summary: 'Role assignment is exclusively managed in /admin/team' }),
    __param(0, Param('id')),
    __param(1, Body('role')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateRole", null);
__decorate([
    Patch('admin/users/:id/status'),
    Roles('ADMIN'),
    RequirePermissions('manage_users'),
    ApiOperation({ summary: 'Superadmin: Toggle active/suspended user status' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateUserStatusDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateStatus", null);
UsersController = __decorate([
    ApiTags('Users'),
    ApiBearerAuth(),
    Controller('api/v1'),
    __metadata("design:paramtypes", [UsersService,
        PermissionsService])
], UsersController);
export { UsersController };
//# sourceMappingURL=users.controller.js.map