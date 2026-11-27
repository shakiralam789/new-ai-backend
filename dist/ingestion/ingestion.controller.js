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
import { Controller, Post, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IngestionService } from './ingestion.service.js';
import { Roles, RequirePermissions } from '../common/decorators/index.js';
let IngestionController = class IngestionController {
    ingestionService;
    constructor(ingestionService) {
        this.ingestionService = ingestionService;
    }
    async triggerIngestion() {
        return this.ingestionService.ingestAllSources();
    }
    async reanalyzeArticle(articleId) {
        return this.ingestionService.reanalyzeArticleWithAi(articleId);
    }
};
__decorate([
    Post(),
    Roles('ADMIN'),
    RequirePermissions('trigger_crawl'),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary: 'Trigger live news crawl and dynamic intelligence analysis' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "triggerIngestion", null);
__decorate([
    Post('analyze/:articleId'),
    Roles('ADMIN'),
    RequirePermissions('trigger_crawl'),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary: 'Trigger AI intelligence analysis for a specific article' }),
    __param(0, Param('articleId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "reanalyzeArticle", null);
IngestionController = __decorate([
    ApiTags('Admin - Ingestion'),
    ApiBearerAuth(),
    Controller('api/v1/admin/sources/ingest'),
    __metadata("design:paramtypes", [IngestionService])
], IngestionController);
export { IngestionController };
//# sourceMappingURL=ingestion.controller.js.map