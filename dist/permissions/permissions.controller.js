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
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PermissionsService } from './permissions.service.js';
import { Roles, Public, CurrentUser, RateLimit } from '../common/decorators/index.js';
import { AddTeamMemberDto, CreateCustomRoleDto, DirectCreateTeamMemberDto, InviteExistingUserDto, SetInvitationPasswordDto, UpdateCustomRoleDto, UpdateTeamMemberDto, } from './dto/permissions.dto.js';
let PermissionsController = class PermissionsController {
    permissionsService;
    constructor(permissionsService) {
        this.permissionsService = permissionsService;
    }
    async getCustomRoles() {
        return this.permissionsService.getAllCustomRoles();
    }
    async getAvailablePermissions() {
        return this.permissionsService.getAvailablePermissions();
    }
    async createCustomRole(body) {
        return this.permissionsService.createCustomRole(body);
    }
    async updateCustomRole(id, body) {
        return this.permissionsService.updateCustomRole(id, body);
    }
    async deleteCustomRole(id) {
        return this.permissionsService.deleteCustomRole(id);
    }
    async getTeamMembers() {
        return this.permissionsService.getTeamMembers();
    }
    async addTeamMember(body) {
        return this.permissionsService.addTeamMember(body);
    }
    async updateTeamMember(id, body) {
        return this.permissionsService.updateTeamMember(id, body);
    }
    async removeTeamMember(id) {
        return this.permissionsService.removeTeamMember(id);
    }
    async searchUsers(search, q) {
        return this.permissionsService.searchUsersForInvite(search || q || '');
    }
    async inviteExistingUser(inviterId, body) {
        return this.permissionsService.inviteExistingUser(inviterId, body);
    }
    async directCreateTeamMember(inviterId, body) {
        return this.permissionsService.directCreateTeamMember(inviterId, body);
    }
    async getAllInvitations() {
        return this.permissionsService.getAllInvitations();
    }
    async revokeInvitation(id) {
        return this.permissionsService.revokeInvitation(id);
    }
    async resendInvitation(id) {
        return this.permissionsService.resendInvitation(id);
    }
    async getInvitationByToken(token) {
        return this.permissionsService.getInvitationByToken(token);
    }
    async setPasswordForInvitation(token, body) {
        return this.permissionsService.setPasswordForInvitation(token, body.password);
    }
};
__decorate([
    Get('roles'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Get all custom roles with permissions & user counts' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "getCustomRoles", null);
__decorate([
    Get('permissions'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Get all available system permissions' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "getAvailablePermissions", null);
__decorate([
    Post('roles'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Create a new custom role' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateCustomRoleDto]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "createCustomRole", null);
__decorate([
    Patch('roles/:id'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Update a custom role name, description, or permissions' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateCustomRoleDto]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "updateCustomRole", null);
__decorate([
    Delete('roles/:id'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Delete a custom role' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "deleteCustomRole", null);
__decorate([
    Get('members'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: List all team members with assigned custom roles' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "getTeamMembers", null);
__decorate([
    Post('members'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Add/invite member and assign custom role' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AddTeamMemberDto]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "addTeamMember", null);
__decorate([
    Patch('members/:id'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Update team member custom role assignment or status' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateTeamMemberDto]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "updateTeamMember", null);
__decorate([
    Delete('members/:id'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Demote/remove a team member' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "removeTeamMember", null);
__decorate([
    Get('search-users'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Dedicated API search registered users by email or name' }),
    __param(0, Query('search')),
    __param(1, Query('q')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "searchUsers", null);
__decorate([
    Post('invite'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Method 1 - Invite existing user to join Admin Team' }),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, InviteExistingUserDto]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "inviteExistingUser", null);
__decorate([
    Post('direct-create'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Method 2 - Direct create brand new team member' }),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, DirectCreateTeamMemberDto]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "directCreateTeamMember", null);
__decorate([
    Get('invitations'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: List all pending and historical team invitations' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "getAllInvitations", null);
__decorate([
    Delete('invitations/:id'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Revoke a pending team invitation' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "revokeInvitation", null);
__decorate([
    Post('invitations/:id/resend'),
    Roles('SUPER_ADMIN'),
    ApiOperation({ summary: 'Superadmin: Resend a team invitation email' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "resendInvitation", null);
__decorate([
    Public(),
    RateLimit(20),
    Get('invitations/token/:token'),
    ApiOperation({ summary: 'Public: Inspect invitation details for email acceptance link' }),
    __param(0, Param('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "getInvitationByToken", null);
__decorate([
    Public(),
    RateLimit(5, 10),
    Post('invitations/token/:token/set-password'),
    ApiOperation({ summary: 'Public: Set password for direct team onboarding' }),
    __param(0, Param('token')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, SetInvitationPasswordDto]),
    __metadata("design:returntype", Promise)
], PermissionsController.prototype, "setPasswordForInvitation", null);
PermissionsController = __decorate([
    ApiTags('Permissions & Team'),
    ApiBearerAuth(),
    Controller('api/v1/admin/team'),
    __metadata("design:paramtypes", [PermissionsService])
], PermissionsController);
export { PermissionsController };
//# sourceMappingURL=permissions.controller.js.map