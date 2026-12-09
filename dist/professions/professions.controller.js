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
import { ProfessionsService } from './professions.service.js';
import { CurrentUser, Public, Roles, RequirePermissions } from '../common/decorators/index.js';
import { ApproveProfessionDto, CreateProfessionDto, SubmitCustomProfessionDto, UpdateProfessionDto, } from './dto/professions.dto.js';
let ProfessionsController = class ProfessionsController {
    professionsService;
    constructor(professionsService) {
        this.professionsService = professionsService;
    }
    async getApprovedProfessions() {
        return this.professionsService.getApprovedProfessions();
    }
    async submitCustomProfession(body, userId) {
        return this.professionsService.submitCustomProfession(body.title, body.category, userId);
    }
    async getAdminProfessions(status) {
        return this.professionsService.getAllProfessionsForAdmin(status);
    }
    async createProfession(body) {
        return this.professionsService.createProfessionByAdmin(body.title, body.category);
    }
    async approveProfession(id, body) {
        return this.professionsService.approveProfession(id, body?.category);
    }
    async rejectProfession(id) {
        return this.professionsService.rejectProfession(id);
    }
    async updateProfession(id, body) {
        return this.professionsService.updateProfession(id, body.title, body.category);
    }
    async deleteProfession(id) {
        return this.professionsService.deleteProfession(id);
    }
};
__decorate([
    Public(),
    Get('professions'),
    ApiOperation({ summary: 'Get all approved professions' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ProfessionsController.prototype, "getApprovedProfessions", null);
__decorate([
    Post('professions/custom'),
    ApiBearerAuth(),
    ApiOperation({ summary: 'User: Submit a custom profession for review' }),
    __param(0, Body()),
    __param(1, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [SubmitCustomProfessionDto, String]),
    __metadata("design:returntype", Promise)
], ProfessionsController.prototype, "submitCustomProfession", null);
__decorate([
    Get('admin/professions'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_professions'),
    ApiOperation({ summary: 'Admin: Get all professions with stats & filter' }),
    __param(0, Query('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ProfessionsController.prototype, "getAdminProfessions", null);
__decorate([
    Post('admin/professions'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_professions'),
    ApiOperation({ summary: 'Admin: Create a new approved profession' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateProfessionDto]),
    __metadata("design:returntype", Promise)
], ProfessionsController.prototype, "createProfession", null);
__decorate([
    Patch('admin/professions/:id/approve'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_professions'),
    ApiOperation({ summary: 'Admin: Approve a pending profession' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ApproveProfessionDto]),
    __metadata("design:returntype", Promise)
], ProfessionsController.prototype, "approveProfession", null);
__decorate([
    Patch('admin/professions/:id/reject'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_professions'),
    ApiOperation({ summary: 'Admin: Reject a pending profession' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ProfessionsController.prototype, "rejectProfession", null);
__decorate([
    Patch('admin/professions/:id'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_professions'),
    ApiOperation({ summary: 'Admin: Edit a profession' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateProfessionDto]),
    __metadata("design:returntype", Promise)
], ProfessionsController.prototype, "updateProfession", null);
__decorate([
    Delete('admin/professions/:id'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_professions'),
    ApiOperation({ summary: 'Admin: Delete a profession' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ProfessionsController.prototype, "deleteProfession", null);
ProfessionsController = __decorate([
    ApiTags('Professions'),
    Controller('api/v1'),
    __metadata("design:paramtypes", [ProfessionsService])
], ProfessionsController);
export { ProfessionsController };
//# sourceMappingURL=professions.controller.js.map