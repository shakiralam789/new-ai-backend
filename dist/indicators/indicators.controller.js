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
import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IndicatorsService } from './indicators.service.js';
import { Public, Roles, RequirePermissions } from '../common/decorators/index.js';
let IndicatorsController = class IndicatorsController {
    indicatorsService;
    constructor(indicatorsService) {
        this.indicatorsService = indicatorsService;
    }
    async getIndicators() {
        const data = await this.indicatorsService.getLatestIndicators();
        return { data };
    }
    async syncIndicators() {
        return this.indicatorsService.syncAllTrustedIndicators(true);
    }
    async adminSyncIndicators() {
        return this.indicatorsService.syncAllTrustedIndicators(true);
    }
    async updateIndicator(slug, body) {
        return this.indicatorsService.updateIndicator(slug, body);
    }
};
__decorate([
    Public(),
    Get('indicators'),
    ApiOperation({ summary: 'Get current economic indicators' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IndicatorsController.prototype, "getIndicators", null);
__decorate([
    Public(),
    Post('indicators/sync'),
    ApiOperation({ summary: 'Trigger dynamic synchronization from trusted sources (BB, DSE, BBS)' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IndicatorsController.prototype, "syncIndicators", null);
__decorate([
    Post('admin/indicators/sync'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_indicators'),
    ApiOperation({ summary: 'Admin trigger to immediately refresh indicators from official sources' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IndicatorsController.prototype, "adminSyncIndicators", null);
__decorate([
    Patch('admin/indicators/:slug'),
    ApiBearerAuth(),
    Roles('ADMIN'),
    RequirePermissions('manage_indicators'),
    ApiOperation({ summary: 'Update economic indicator value (manual emergency override)' }),
    __param(0, Param('slug')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], IndicatorsController.prototype, "updateIndicator", null);
IndicatorsController = __decorate([
    ApiTags('Economic Indicators'),
    Controller('api/v1'),
    __metadata("design:paramtypes", [IndicatorsService])
], IndicatorsController);
export { IndicatorsController };
//# sourceMappingURL=indicators.controller.js.map