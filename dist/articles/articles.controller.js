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
import { Controller, Get, Post, Delete, Param, ParseIntPipe, Query, Body, Res, StreamableFile, HttpCode, HttpStatus, NotFoundException, } from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ArticlesService } from './articles.service.js';
import { ArticleSpeechService, SPEECH_CACHE_VERSION } from './article-speech.service.js';
import { SpeechTicketService } from './speech-ticket.service.js';
import { CurrentUser, Public, RateLimit } from '../common/decorators/index.js';
import { ArticleFeedbackDto, ArticleSpeechPlanQueryDto, ArticleSpeechQueryDto, ChatWithArticleDto, RecordReadDto, TranslateArticleDto, } from './dto/articles.dto.js';
function toPositiveInt(value, fallback, max = Number.MAX_SAFE_INTEGER) {
    const n = Number.parseInt(value ?? '', 10);
    return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : fallback;
}
let ArticlesController = class ArticlesController {
    articlesService;
    speechService;
    speechTickets;
    constructor(articlesService, speechService, speechTickets) {
        this.articlesService = articlesService;
        this.speechService = speechService;
        this.speechTickets = speechTickets;
    }
    async findAll(page, limit, topic, sourceId, search, lang, date) {
        return this.articlesService.findAll({
            page: toPositiveInt(page, 1),
            limit: toPositiveInt(limit, 20, 100),
            status: 'PUBLISHED',
            topic,
            sourceId,
            search,
            lang,
            date,
        });
    }
    async getFeed(userId, page, limit, lang, date) {
        return this.articlesService.getPersonalizedFeed(userId, {
            page: toPositiveInt(page, 1),
            limit: toPositiveInt(limit, 30, 100),
            lang,
            date,
        });
    }
    async getSaved(userId, page, limit, lang) {
        return this.articlesService.getSavedArticles(userId, toPositiveInt(page, 1), toPositiveInt(limit, 50, 100), lang);
    }
    async findOne(id) {
        const article = await this.articlesService.findById(id);
        if (article.status !== 'PUBLISHED') {
            throw new NotFoundException('Article not found');
        }
        return article;
    }
    async translateArticle(id, body, userId) {
        return this.articlesService.translateArticle(id, body.targetLang || 'bn', userId);
    }
    async save(userId, articleId) {
        return this.articlesService.saveArticle(userId, articleId);
    }
    async unsave(userId, articleId) {
        return this.articlesService.unsaveArticle(userId, articleId);
    }
    async feedback(userId, articleId, body) {
        return this.articlesService.addFeedback(userId, articleId, body.type);
    }
    async recordRead(userId, articleId, body) {
        return this.articlesService.recordReading(userId, articleId, body.durationSecs);
    }
    async getSpeechPlan(id, query, userId) {
        const segments = await this.speechService.getPlan(id, query.lang, query.mode ?? 'summary');
        const ticket = await this.speechTickets.issue(userId, id);
        return { segments, version: SPEECH_CACHE_VERSION, ticket };
    }
    async getSpeechSegmentTiming(id, segment, query, res) {
        this.speechTickets.verify(query.t, id);
        const timing = await this.speechService.getSegmentTiming(id, segment, query.voice, query.lang, query.mode ?? 'summary');
        res.set({ 'Cache-Control': 'private, max-age=86400' });
        return timing;
    }
    async getSpeechSegment(id, segment, query, res) {
        this.speechTickets.verify(query.t, id);
        const audio = await this.speechService.openSegmentAudio(id, segment, query.voice, query.lang, query.mode ?? 'summary');
        if ('file' in audio) {
            res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=86400' });
            return new StreamableFile(createReadStream(audio.file));
        }
        res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' });
        return new StreamableFile(audio.stream);
    }
    async getStrategicQuestions(id, lang = 'en') {
        return this.articlesService.getStrategicQuestions(id, lang);
    }
    async chatWithArticle(id, body, userId) {
        const message = body.message.trim();
        if (!message) {
            return { reply: '' };
        }
        return this.articlesService.chatWithArticle(id, message, body.history || [], body.lang || 'en', userId);
    }
};
__decorate([
    Public(),
    Get(),
    ApiOperation({ summary: 'List articles with pagination, filtering, and search' }),
    __param(0, Query('page')),
    __param(1, Query('limit')),
    __param(2, Query('topic')),
    __param(3, Query('sourceId')),
    __param(4, Query('search')),
    __param(5, Query('lang')),
    __param(6, Query('date')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "findAll", null);
__decorate([
    Get('feed'),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Get AI personalized feed matching user interests' }),
    __param(0, CurrentUser('id')),
    __param(1, Query('page')),
    __param(2, Query('limit')),
    __param(3, Query('lang')),
    __param(4, Query('date')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "getFeed", null);
__decorate([
    Get('saved'),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Get user saved bookmarked articles' }),
    __param(0, CurrentUser('id')),
    __param(1, Query('page')),
    __param(2, Query('limit')),
    __param(3, Query('lang')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "getSaved", null);
__decorate([
    Public(),
    RateLimit(60),
    Get(':id'),
    ApiOperation({ summary: 'Get article by ID with analysis' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "findOne", null);
__decorate([
    Public(),
    RateLimit(20),
    Post(':id/translate'),
    ApiOperation({ summary: 'Translate article content and dossier to Bengali or target language' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __param(2, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, TranslateArticleDto, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "translateArticle", null);
__decorate([
    Post(':id/save'),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Save/bookmark an article' }),
    __param(0, CurrentUser('id')),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "save", null);
__decorate([
    Delete(':id/save'),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Remove saved article' }),
    __param(0, CurrentUser('id')),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "unsave", null);
__decorate([
    Post(':id/feedback'),
    HttpCode(HttpStatus.OK),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Submit feedback on an article' }),
    __param(0, CurrentUser('id')),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, ArticleFeedbackDto]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "feedback", null);
__decorate([
    Post(':id/read'),
    HttpCode(HttpStatus.OK),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Record reading event' }),
    __param(0, CurrentUser('id')),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, RecordReadDto]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "recordRead", null);
__decorate([
    RateLimit(120),
    Get(':id/speech/plan'),
    ApiOperation({ summary: 'Sentences of the read-aloud script, grouped into audio segments (signed-in users)' }),
    __param(0, Param('id')),
    __param(1, Query()),
    __param(2, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ArticleSpeechPlanQueryDto, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "getSpeechPlan", null);
__decorate([
    Public(),
    RateLimit(120),
    Get(':id/speech/:segment/timing'),
    ApiOperation({ summary: 'When each sentence and word of a speech segment is spoken (seconds)' }),
    __param(0, Param('id')),
    __param(1, Param('segment', ParseIntPipe)),
    __param(2, Query()),
    __param(3, Res({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number, ArticleSpeechQueryDto, Object]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "getSpeechSegmentTiming", null);
__decorate([
    Public(),
    RateLimit(120),
    Get(':id/speech/:segment'),
    ApiOperation({ summary: 'One segment of the article read aloud with an AI voice (audio/wav)' }),
    __param(0, Param('id')),
    __param(1, Param('segment', ParseIntPipe)),
    __param(2, Query()),
    __param(3, Res({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number, ArticleSpeechQueryDto, Object]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "getSpeechSegment", null);
__decorate([
    Public(),
    RateLimit(30),
    Get(':id/strategic-questions'),
    ApiOperation({ summary: 'Get AI analyzed 2 news-specific questions and answers' }),
    __param(0, Param('id')),
    __param(1, Query('lang')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "getStrategicQuestions", null);
__decorate([
    Public(),
    RateLimit(10),
    Post(':id/chat'),
    ApiOperation({ summary: 'Chat with AI about the article' }),
    __param(0, Param('id')),
    __param(1, Body()),
    __param(2, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ChatWithArticleDto, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "chatWithArticle", null);
ArticlesController = __decorate([
    ApiTags('Articles'),
    Controller('api/v1/articles'),
    __metadata("design:paramtypes", [ArticlesService,
        ArticleSpeechService,
        SpeechTicketService])
], ArticlesController);
export { ArticlesController };
//# sourceMappingURL=articles.controller.js.map