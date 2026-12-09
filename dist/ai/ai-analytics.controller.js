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
import { Controller, Get, Patch, Body, Query, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AiAnalyticsService } from './ai-analytics.service.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';
import { UpdateAiAlertsDto, UpdateAiPricingDto } from './dto/ai-analytics.dto.js';
let AiAnalyticsController = class AiAnalyticsController {
    analyticsService;
    constructor(analyticsService) {
        this.analyticsService = analyticsService;
    }
    async getOverview(query) {
        return this.analyticsService.getOverview(query);
    }
    async getBreakdown(query) {
        return this.analyticsService.getBreakdown(query);
    }
    async getLogs(query) {
        return this.analyticsService.getLogs(query);
    }
    async getTimeseries(query) {
        return this.analyticsService.getTimeseries(query);
    }
    async getUserUsage(query) {
        return this.analyticsService.getUserUsage(query);
    }
    async getAlerts() {
        return this.analyticsService.getAlerts();
    }
    async updateAlerts(body) {
        return this.analyticsService.updateAlerts(body);
    }
    async getPricing() {
        return this.analyticsService.getPricing();
    }
    async updatePricing(id, body) {
        return this.analyticsService.updatePricing(id, body.inputPricePerM, body.outputPricePerM);
    }
};
__decorate([
    Get('overview'),
    ApiOperation({ summary: 'Get overall AI usage, token consumption, and cost overview' }),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "getOverview", null);
__decorate([
    Get('breakdown'),
    ApiOperation({ summary: 'Get AI usage breakdown by provider, model, and operation' }),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "getBreakdown", null);
__decorate([
    Get('logs'),
    ApiOperation({ summary: 'Get individual AI request logs with filters and pagination' }),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "getLogs", null);
__decorate([
    Get('timeseries'),
    ApiOperation({ summary: 'Get daily token and cost timeseries for charts' }),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "getTimeseries", null);
__decorate([
    Get('users'),
    ApiOperation({ summary: 'Get user-level AI usage metrics' }),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "getUserUsage", null);
__decorate([
    Get('alerts'),
    ApiOperation({ summary: 'Get AI budget and alert configurations' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "getAlerts", null);
__decorate([
    Patch('alerts'),
    ApiOperation({ summary: 'Update AI budget and alert thresholds' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [UpdateAiAlertsDto]),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "updateAlerts", null);
__decorate([
    Get('pricing'),
    ApiOperation({ summary: 'Get model pricing configurations' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "getPricing", null);
__decorate([
    Patch('pricing/:id'),
    ApiOperation({ summary: 'Update model pricing per million tokens' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateAiPricingDto]),
    __metadata("design:returntype", Promise)
], AiAnalyticsController.prototype, "updatePricing", null);
AiAnalyticsController = __decorate([
    ApiTags('Admin AI Usage & Cost Analytics'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_ai'),
    Controller('api/v1/admin/ai-analytics'),
    __metadata("design:paramtypes", [AiAnalyticsService])
], AiAnalyticsController);
export { AiAnalyticsController };
//# sourceMappingURL=ai-analytics.controller.js.map