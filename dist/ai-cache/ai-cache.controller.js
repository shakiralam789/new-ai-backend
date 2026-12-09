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
import { Controller, Get, Post, Delete, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AiCacheService } from './ai-cache.service.js';
import { Roles, RequirePermissions } from '../common/decorators/index.js';
let AiCacheController = class AiCacheController {
    cacheService;
    constructor(cacheService) {
        this.cacheService = cacheService;
    }
    async getMetrics() {
        return this.cacheService.getMetrics();
    }
    async invalidateTag(tag) {
        const deletedCount = await this.cacheService.invalidateTag(tag);
        return { success: true, invalidatedCount: deletedCount };
    }
    async resetMetrics() {
        await this.cacheService.resetMetrics();
        return { success: true, message: 'Metrics reset successfully' };
    }
};
__decorate([
    Get('metrics'),
    ApiOperation({ summary: 'Get AI caching metrics, hit rates, and estimated cost savings' }),
    ApiResponse({ status: 200, description: 'AI cache metrics retrieved successfully' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AiCacheController.prototype, "getMetrics", null);
__decorate([
    Delete('tags/:tag'),
    ApiOperation({ summary: 'Invalidate cached AI results for a specific tag' }),
    __param(0, Param('tag')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AiCacheController.prototype, "invalidateTag", null);
__decorate([
    Post('reset-metrics'),
    ApiOperation({ summary: 'Reset AI cache metrics counters' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AiCacheController.prototype, "resetMetrics", null);
AiCacheController = __decorate([
    ApiTags('AI Caching & Analytics'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_ai'),
    Controller('api/v1/ai/cache'),
    __metadata("design:paramtypes", [AiCacheService])
], AiCacheController);
export { AiCacheController };
//# sourceMappingURL=ai-cache.controller.js.map