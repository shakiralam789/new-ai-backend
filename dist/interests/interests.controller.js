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
import { Controller, Get, Put, Post, Patch, Delete, Body, Param, HttpCode, HttpStatus, } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { InterestsService } from './interests.service.js';
import { IngestionService } from '../ingestion/ingestion.service.js';
import { CurrentUser, Public, Roles, RequirePermissions } from '../common/decorators/index.js';
import { CreateInterestCategoryDto, SetUserInterestsDto, UpdateInterestCategoryDto, } from './dto/interests.dto.js';
let InterestsController = class InterestsController {
    interestsService;
    ingestionService;
    constructor(interestsService, ingestionService) {
        this.interestsService = interestsService;
        this.ingestionService = ingestionService;
    }
    async getCategories() {
        return this.interestsService.getAllCategories();
    }
    async getAdminCategories() {
        return this.interestsService.getAllAdminCategories();
    }
    async createCategory(body) {
        const res = await this.interestsService.createCategory(body);
        this.ingestionService.clearRulesCache();
        return res;
    }
    async updateCategory(id, body) {
        const res = await this.interestsService.updateCategory(id, body);
        this.ingestionService.clearRulesCache();
        return res;
    }
    async deleteCategory(id) {
        const res = await this.interestsService.deleteCategory(id);
        this.ingestionService.clearRulesCache();
        return res;
    }
    async reclassifyArticles() {
        return this.ingestionService.reclassifyArticles(300);
    }
    async getMyInterests(userId) {
        return this.interestsService.getUserInterests(userId);
    }
    async setMyInterests(userId, body) {
        return this.interestsService.setUserInterests(userId, body.categoryIds);
    }
    async resetMyInterests(userId) {
        return this.interestsService.resetUserInterests(userId);
    }
};
__decorate([
    Public(),
    Get('interests/categories'),
    ApiOperation({ summary: 'Get all active interest categories' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "getCategories", null);
__decorate([
    Get('admin/interests'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_interests'),
    ApiOperation({ summary: 'Admin: Get all interest categories with stats' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "getAdminCategories", null);
__decorate([
    Post('admin/interests'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_interests'),
    ApiOperation({ summary: 'Admin: Create new interest category' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateInterestCategoryDto]),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "createCategory", null);
__decorate([
    Patch('admin/interests/:id'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_interests'),
    ApiOperation({ summary: 'Admin: Update existing interest category' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateInterestCategoryDto]),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "updateCategory", null);
__decorate([
    Delete('admin/interests/:id'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_interests'),
    ApiOperation({ summary: 'Admin: Delete interest category' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "deleteCategory", null);
__decorate([
    Post('admin/interests/reclassify'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_interests'),
    ApiOperation({ summary: 'Admin: Reclassify recent articles using dynamic rules' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "reclassifyArticles", null);
__decorate([
    Get('users/me/interests'),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Get current user interests' }),
    __param(0, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "getMyInterests", null);
__decorate([
    Put('users/me/interests'),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Set user interests (replaces all)' }),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, SetUserInterestsDto]),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "setMyInterests", null);
__decorate([
    Post('users/me/interests/reset'),
    HttpCode(HttpStatus.OK),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Reset all learned and selected interests' }),
    __param(0, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], InterestsController.prototype, "resetMyInterests", null);
InterestsController = __decorate([
    ApiTags('Interests'),
    Controller('api/v1'),
    __metadata("design:paramtypes", [InterestsService,
        IngestionService])
], InterestsController);
export { InterestsController };
//# sourceMappingURL=interests.controller.js.map