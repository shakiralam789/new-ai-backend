var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Controller, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IngestionService } from './ingestion.service.js';
import { Roles } from '../common/decorators/index.js';
let IngestionController = class IngestionController {
    ingestionService;
    constructor(ingestionService) {
        this.ingestionService = ingestionService;
    }
    async triggerIngestion() {
        return this.ingestionService.ingestAllSources();
    }
};
__decorate([
    Post(),
    Roles('ADMIN'),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary: 'Trigger live news crawl and dynamic intelligence analysis' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "triggerIngestion", null);
IngestionController = __decorate([
    ApiTags('Admin - Ingestion'),
    ApiBearerAuth(),
    Controller('api/v1/admin/sources/ingest'),
    __metadata("design:paramtypes", [IngestionService])
], IngestionController);
export { IngestionController };
//# sourceMappingURL=ingestion.controller.js.map