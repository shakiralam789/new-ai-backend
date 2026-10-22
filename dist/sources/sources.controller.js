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
import { Controller, Get, Patch, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SourcesService } from './sources.service.js';
import { Roles } from '../common/decorators/index.js';
let SourcesController = class SourcesController {
    sourcesService;
    constructor(sourcesService) {
        this.sourcesService = sourcesService;
    }
    async findAll(enabled, category) {
        return this.sourcesService.findAll({
            enabled: enabled !== undefined ? enabled === 'true' : undefined,
            category,
        });
    }
    async getHealth() {
        return this.sourcesService.getSourceHealth();
    }
    async findOne(id) {
        return this.sourcesService.findById(id);
    }
    async update(id, body) {
        return this.sourcesService.update(id, body);
    }
};
__decorate([
    Get(),
    Roles('ADMIN', 'EDITOR'),
    ApiOperation({ summary: 'List all news sources' }),
    __param(0, Query('enabled')),
    __param(1, Query('category')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], SourcesController.prototype, "findAll", null);
__decorate([
    Get('health'),
    Roles('ADMIN'),
    ApiOperation({ summary: 'Get source ingestion health' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SourcesController.prototype, "getHealth", null);
__decorate([
    Get(':id'),
    Roles('ADMIN', 'EDITOR'),
    ApiOperation({ summary: 'Get source by ID' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SourcesController.prototype, "findOne", null);
__decorate([
    Patch(':id'),
    Roles('ADMIN'),
    ApiOperation({ summary: 'Update source settings' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], SourcesController.prototype, "update", null);
SourcesController = __decorate([
    ApiTags('Admin - Sources'),
    ApiBearerAuth(),
    Controller('api/v1/admin/sources'),
    __metadata("design:paramtypes", [SourcesService])
], SourcesController);
export { SourcesController };
//# sourceMappingURL=sources.controller.js.map