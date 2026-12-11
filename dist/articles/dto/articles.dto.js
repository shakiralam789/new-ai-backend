var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateNested, } from 'class-validator';
import { SPEECH_MODES, SPEECH_VOICES } from '../speech-voices.js';
export class TranslateArticleDto {
    targetLang;
}
__decorate([
    IsOptional(),
    IsIn(['bn', 'en']),
    __metadata("design:type", String)
], TranslateArticleDto.prototype, "targetLang", void 0);
export class ArticleFeedbackDto {
    type;
}
__decorate([
    IsIn(['helpful', 'misleading', 'RELEVANT', 'IRRELEVANT', 'MORE_LIKE_THIS', 'LESS_LIKE_THIS']),
    __metadata("design:type", String)
], ArticleFeedbackDto.prototype, "type", void 0);
export class RecordReadDto {
    durationSecs;
}
__decorate([
    IsOptional(),
    IsInt(),
    Min(0),
    Max(86400),
    __metadata("design:type", Number)
], RecordReadDto.prototype, "durationSecs", void 0);
export class ChatHistoryItemDto {
    role;
    content;
}
__decorate([
    IsIn(['user', 'assistant']),
    __metadata("design:type", String)
], ChatHistoryItemDto.prototype, "role", void 0);
__decorate([
    IsString(),
    MaxLength(10000),
    __metadata("design:type", String)
], ChatHistoryItemDto.prototype, "content", void 0);
export class ChatWithArticleDto {
    message;
    history;
    lang;
}
__decorate([
    IsString(),
    MaxLength(1000),
    __metadata("design:type", String)
], ChatWithArticleDto.prototype, "message", void 0);
__decorate([
    IsOptional(),
    IsArray(),
    ArrayMaxSize(50),
    ValidateNested({ each: true }),
    Type(() => ChatHistoryItemDto),
    __metadata("design:type", Array)
], ChatWithArticleDto.prototype, "history", void 0);
__decorate([
    IsOptional(),
    IsIn(['bn', 'en']),
    __metadata("design:type", String)
], ChatWithArticleDto.prototype, "lang", void 0);
export class ArticleSpeechPlanQueryDto {
    lang;
    mode;
}
__decorate([
    IsIn(['bn', 'en']),
    __metadata("design:type", String)
], ArticleSpeechPlanQueryDto.prototype, "lang", void 0);
__decorate([
    IsOptional(),
    IsIn(SPEECH_MODES),
    __metadata("design:type", String)
], ArticleSpeechPlanQueryDto.prototype, "mode", void 0);
export class ArticleSpeechQueryDto {
    voice;
    v;
    t;
    lang;
    mode;
}
__decorate([
    IsIn(SPEECH_VOICES),
    __metadata("design:type", String)
], ArticleSpeechQueryDto.prototype, "voice", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(10),
    __metadata("design:type", String)
], ArticleSpeechQueryDto.prototype, "v", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(1000),
    __metadata("design:type", String)
], ArticleSpeechQueryDto.prototype, "t", void 0);
__decorate([
    IsIn(['bn', 'en']),
    __metadata("design:type", String)
], ArticleSpeechQueryDto.prototype, "lang", void 0);
__decorate([
    IsOptional(),
    IsIn(SPEECH_MODES),
    __metadata("design:type", String)
], ArticleSpeechQueryDto.prototype, "mode", void 0);
//# sourceMappingURL=articles.dto.js.map