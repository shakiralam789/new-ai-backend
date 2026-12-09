var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength, } from 'class-validator';
import { SourceCategory } from '@prisma/client';
const FEED_URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true };
export class UpdateSourceDto {
    name;
    domain;
    feedUrl;
    category;
    language;
    reliabilityRating;
    fetchIntervalMins;
    isEnabled;
}
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    MaxLength(200),
    __metadata("design:type", String)
], UpdateSourceDto.prototype, "name", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    MaxLength(253),
    __metadata("design:type", String)
], UpdateSourceDto.prototype, "domain", void 0);
__decorate([
    IsOptional(),
    IsUrl(FEED_URL_OPTIONS),
    MaxLength(2048),
    __metadata("design:type", String)
], UpdateSourceDto.prototype, "feedUrl", void 0);
__decorate([
    IsOptional(),
    IsEnum(SourceCategory),
    __metadata("design:type", String)
], UpdateSourceDto.prototype, "category", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(10),
    __metadata("design:type", String)
], UpdateSourceDto.prototype, "language", void 0);
__decorate([
    IsOptional(),
    IsInt(),
    Min(0),
    Max(100),
    __metadata("design:type", Number)
], UpdateSourceDto.prototype, "reliabilityRating", void 0);
__decorate([
    IsOptional(),
    IsInt(),
    Min(5),
    Max(10080),
    __metadata("design:type", Number)
], UpdateSourceDto.prototype, "fetchIntervalMins", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateSourceDto.prototype, "isEnabled", void 0);
export class CreateSourceDto {
    name;
    domain;
    feedUrl;
    category;
    language;
    reliabilityRating;
    fetchIntervalMins;
    isEnabled;
}
__decorate([
    IsString(),
    MinLength(1),
    MaxLength(200),
    __metadata("design:type", String)
], CreateSourceDto.prototype, "name", void 0);
__decorate([
    IsString(),
    MinLength(1),
    MaxLength(253),
    __metadata("design:type", String)
], CreateSourceDto.prototype, "domain", void 0);
__decorate([
    IsUrl(FEED_URL_OPTIONS),
    MaxLength(2048),
    __metadata("design:type", String)
], CreateSourceDto.prototype, "feedUrl", void 0);
__decorate([
    IsOptional(),
    IsEnum(SourceCategory),
    __metadata("design:type", String)
], CreateSourceDto.prototype, "category", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(10),
    __metadata("design:type", String)
], CreateSourceDto.prototype, "language", void 0);
__decorate([
    IsOptional(),
    IsInt(),
    Min(0),
    Max(100),
    __metadata("design:type", Number)
], CreateSourceDto.prototype, "reliabilityRating", void 0);
__decorate([
    IsOptional(),
    IsInt(),
    Min(5),
    Max(10080),
    __metadata("design:type", Number)
], CreateSourceDto.prototype, "fetchIntervalMins", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateSourceDto.prototype, "isEnabled", void 0);
//# sourceMappingURL=sources.dto.js.map