var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Controller, Get } from '@nestjs/common';
import { IndicatorsService } from './indicators.service.js';
import { Public } from '../common/decorators/public.decorator.js';
let IndicatorsController = class IndicatorsController {
    indicatorsService;
    constructor(indicatorsService) {
        this.indicatorsService = indicatorsService;
    }
    async getIndicators() {
        const data = await this.indicatorsService.getLatestIndicators();
        return { data };
    }
};
__decorate([
    Public(),
    Get(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IndicatorsController.prototype, "getIndicators", null);
IndicatorsController = __decorate([
    Controller('api/v1/indicators'),
    __metadata("design:paramtypes", [IndicatorsService])
], IndicatorsController);
export { IndicatorsController };
//# sourceMappingURL=indicators.controller.js.map