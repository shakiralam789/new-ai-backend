var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength, } from 'class-validator';
class InterestCategoryFieldsDto {
    nameBn;
    slug;
    icon;
    description;
    keywords;
    negativeKeywords;
    sortOrder;
    isActive;
}
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(100),
    __metadata("design:type", String)
], InterestCategoryFieldsDto.prototype, "nameBn", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(100),
    Matches(/^[a-z0-9-]+$/, { message: 'slug may contain only lowercase letters, digits and dashes' }),
    __metadata("design:type", String)
], InterestCategoryFieldsDto.prototype, "slug", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(50),
    __metadata("design:type", String)
], InterestCategoryFieldsDto.prototype, "icon", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(1000),
    __metadata("design:type", String)
], InterestCategoryFieldsDto.prototype, "description", void 0);
__decorate([
    IsOptional(),
    IsArray(),
    ArrayMaxSize(500),
    IsString({ each: true }),
    MaxLength(100, { each: true }),
    __metadata("design:type", Array)
], InterestCategoryFieldsDto.prototype, "keywords", void 0);
__decorate([
    IsOptional(),
    IsArray(),
    ArrayMaxSize(500),
    IsString({ each: true }),
    MaxLength(100, { each: true }),
    __metadata("design:type", Array)
], InterestCategoryFieldsDto.prototype, "negativeKeywords", void 0);
__decorate([
    IsOptional(),
    IsInt(),
    __metadata("design:type", Number)
], InterestCategoryFieldsDto.prototype, "sortOrder", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], InterestCategoryFieldsDto.prototype, "isActive", void 0);
export class UpdateInterestCategoryDto extends InterestCategoryFieldsDto {
    nameEn;
}
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], UpdateInterestCategoryDto.prototype, "nameEn", void 0);
export class CreateInterestCategoryDto extends InterestCategoryFieldsDto {
    nameEn;
}
__decorate([
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], CreateInterestCategoryDto.prototype, "nameEn", void 0);
export class SetUserInterestsDto {
    categoryIds;
}
__decorate([
    IsArray(),
    ArrayMaxSize(100),
    IsUUID('all', { each: true }),
    __metadata("design:type", Array)
], SetUserInterestsDto.prototype, "categoryIds", void 0);
//# sourceMappingURL=interests.dto.js.map