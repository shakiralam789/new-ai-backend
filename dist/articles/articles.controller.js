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
import { Controller, Get, Post, Delete, Param, Query, Body, HttpCode, HttpStatus, } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ArticlesService } from './articles.service.js';
import { CurrentUser, Public } from '../common/decorators/index.js';
let ArticlesController = class ArticlesController {
    articlesService;
    constructor(articlesService) {
        this.articlesService = articlesService;
    }
    async findAll(page, limit, status, topic, sourceId, search, lang, date) {
        return this.articlesService.findAll({
            page: page ? parseInt(page, 10) : 1,
            limit: limit ? parseInt(limit, 10) : 20,
            status: status || 'PUBLISHED',
            topic,
            sourceId,
            search,
            lang,
            date,
        });
    }
    async getFeed(userId, page, limit, lang, date) {
        return this.articlesService.getPersonalizedFeed(userId, {
            page: page ? parseInt(page, 10) : 1,
            limit: limit ? parseInt(limit, 10) : 30,
            lang,
            date,
        });
    }
    async getSaved(userId, page, limit, lang) {
        return this.articlesService.getSavedArticles(userId, page ? parseInt(page, 10) : 1, limit ? parseInt(limit, 10) : 50, lang);
    }
    async findOne(id) {
        return this.articlesService.findById(id);
    }
    async translateArticle(id, targetLang = 'bn', userId) {
        return this.articlesService.translateArticle(id, targetLang, userId);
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
    async getStrategicQuestions(id, lang = 'en') {
        return this.articlesService.getStrategicQuestions(id, lang);
    }
    async chatWithArticle(id, message, history = [], lang = 'en', userId) {
        if (!message || !message.trim()) {
            return { reply: '' };
        }
        return this.articlesService.chatWithArticle(id, message.trim(), history || [], lang, userId);
    }
};
__decorate([
    Public(),
    Get(),
    ApiOperation({ summary: 'List articles with pagination, filtering, and search' }),
    __param(0, Query('page')),
    __param(1, Query('limit')),
    __param(2, Query('status')),
    __param(3, Query('topic')),
    __param(4, Query('sourceId')),
    __param(5, Query('search')),
    __param(6, Query('lang')),
    __param(7, Query('date')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String, String, String]),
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
    Get(':id'),
    ApiOperation({ summary: 'Get article by ID with analysis' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "findOne", null);
__decorate([
    Public(),
    Post(':id/translate'),
    ApiOperation({ summary: 'Translate article content and dossier to Bengali or target language' }),
    __param(0, Param('id')),
    __param(1, Body('targetLang')),
    __param(2, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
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
    __metadata("design:paramtypes", [String, String, Object]),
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
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "recordRead", null);
__decorate([
    Public(),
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
    Post(':id/chat'),
    ApiOperation({ summary: 'Chat with AI about the article' }),
    __param(0, Param('id')),
    __param(1, Body('message')),
    __param(2, Body('history')),
    __param(3, Body('lang')),
    __param(4, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Array, Object, String]),
    __metadata("design:returntype", Promise)
], ArticlesController.prototype, "chatWithArticle", null);
ArticlesController = __decorate([
    ApiTags('Articles'),
    Controller('api/v1/articles'),
    __metadata("design:paramtypes", [ArticlesService])
], ArticlesController);
export { ArticlesController };
//# sourceMappingURL=articles.controller.js.map