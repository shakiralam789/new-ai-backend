var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsIn, IsOptional, IsString, Matches, MaxLength, } from 'class-validator';
import { AnalysisDepth, PreferredLanguage } from '@prisma/client';
const PROFILE_IMAGE_URL = /^(\/uploads\/(avatars|covers)\/[\w.-]+|https?:\/\/[^\s"'<>]+)$/;
export class UpdateProfileDto {
    name;
    profession;
    industry;
    company;
    location;
    bio;
    avatarUrl;
    coverUrl;
}
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(100),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "name", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(200),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "profession", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(200),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "industry", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(200),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "company", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(200),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "location", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(2000),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "bio", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(2048),
    Matches(PROFILE_IMAGE_URL, { message: 'avatarUrl must be an uploaded image path or http(s) URL' }),
    __metadata("design:type", Object)
], UpdateProfileDto.prototype, "avatarUrl", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(2048),
    Matches(PROFILE_IMAGE_URL, { message: 'coverUrl must be an uploaded image path or http(s) URL' }),
    __metadata("design:type", Object)
], UpdateProfileDto.prototype, "coverUrl", void 0);
export class UpdatePreferencesDto {
    preferredLanguage;
    analysisDepth;
    notificationFrequency;
    geographicCoverage;
    quietHoursStart;
    quietHoursEnd;
    darkMode;
}
__decorate([
    IsOptional(),
    IsEnum(PreferredLanguage),
    __metadata("design:type", String)
], UpdatePreferencesDto.prototype, "preferredLanguage", void 0);
__decorate([
    IsOptional(),
    IsEnum(AnalysisDepth),
    __metadata("design:type", String)
], UpdatePreferencesDto.prototype, "analysisDepth", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(20),
    __metadata("design:type", String)
], UpdatePreferencesDto.prototype, "notificationFrequency", void 0);
__decorate([
    IsOptional(),
    IsArray(),
    ArrayMaxSize(20),
    IsString({ each: true }),
    MaxLength(50, { each: true }),
    __metadata("design:type", Array)
], UpdatePreferencesDto.prototype, "geographicCoverage", void 0);
__decorate([
    IsOptional(),
    IsString(),
    Matches(/^([01]\d|2[0-3]):[0-5]\d$/),
    __metadata("design:type", String)
], UpdatePreferencesDto.prototype, "quietHoursStart", void 0);
__decorate([
    IsOptional(),
    IsString(),
    Matches(/^([01]\d|2[0-3]):[0-5]\d$/),
    __metadata("design:type", String)
], UpdatePreferencesDto.prototype, "quietHoursEnd", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdatePreferencesDto.prototype, "darkMode", void 0);
export class UploadImageDto {
    dataUrl;
    type;
}
__decorate([
    IsString(),
    MaxLength(14 * 1024 * 1024),
    __metadata("design:type", String)
], UploadImageDto.prototype, "dataUrl", void 0);
__decorate([
    IsIn(['avatar', 'cover']),
    __metadata("design:type", String)
], UploadImageDto.prototype, "type", void 0);
export class UpdateUserStatusDto {
    isActive;
}
__decorate([
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateUserStatusDto.prototype, "isActive", void 0);
//# sourceMappingURL=users.dto.js.map