import {
  Controller, Get, Post, Delete, Param, Query, Body,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ArticlesService } from './articles.service.js';
import { CurrentUser, Public } from '../common/decorators/index.js';

@ApiTags('Articles')
@Controller('api/v1/articles')
export class ArticlesController {
  constructor(private readonly articlesService: ArticlesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List articles with pagination, filtering, and search' })
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('topic') topic?: string,
    @Query('sourceId') sourceId?: string,
    @Query('search') search?: string,
    @Query('lang') lang?: string,
    @Query('date') date?: string,
  ) {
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

  @Get('feed')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get AI personalized feed matching user interests' })
  async getFeed(
    @CurrentUser('id') userId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('lang') lang?: string,
    @Query('date') date?: string,
  ) {
    return this.articlesService.getPersonalizedFeed(userId, {
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 30,
      lang,
      date,
    });
  }

  @Get('saved')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user saved bookmarked articles' })
  async getSaved(
    @CurrentUser('id') userId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('lang') lang?: string,
  ) {
    return this.articlesService.getSavedArticles(
      userId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
      lang,
    );
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get article by ID with analysis' })
  async findOne(@Param('id') id: string) {
    return this.articlesService.findById(id);
  }

  @Public()
  @Post(':id/translate')
  @ApiOperation({ summary: 'Translate article content and dossier to Bengali or target language' })
  async translateArticle(
    @Param('id') id: string,
    @Body('targetLang') targetLang = 'bn',
    @CurrentUser('id') userId?: string,
  ) {
    return this.articlesService.translateArticle(id, targetLang, userId);
  }

  @Post(':id/save')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save/bookmark an article' })
  async save(
    @CurrentUser('id') userId: string,
    @Param('id') articleId: string,
  ) {
    return this.articlesService.saveArticle(userId, articleId);
  }

  @Delete(':id/save')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove saved article' })
  async unsave(
    @CurrentUser('id') userId: string,
    @Param('id') articleId: string,
  ) {
    return this.articlesService.unsaveArticle(userId, articleId);
  }

  @Post(':id/feedback')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit feedback on an article' })
  async feedback(
    @CurrentUser('id') userId: string,
    @Param('id') articleId: string,
    @Body() body: { type: string },
  ) {
    return this.articlesService.addFeedback(userId, articleId, body.type);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Record reading event' })
  async recordRead(
    @CurrentUser('id') userId: string,
    @Param('id') articleId: string,
    @Body() body: { durationSecs?: number },
  ) {
    return this.articlesService.recordReading(userId, articleId, body.durationSecs);
  }

  @Public()
  @Get(':id/strategic-questions')
  @ApiOperation({ summary: 'Get AI analyzed 2 news-specific questions and answers' })
  async getStrategicQuestions(
    @Param('id') id: string,
    @Query('lang') lang = 'en',
  ) {
    return this.articlesService.getStrategicQuestions(id, lang);
  }

  @Public()
  @Post(':id/chat')
  @ApiOperation({ summary: 'Chat with AI about the article' })
  async chatWithArticle(
    @Param('id') id: string,
    @Body('message') message: string,
    @Body('history') history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
    @Body('lang') lang = 'en',
    @CurrentUser('id') userId?: string,
  ) {
    if (!message || !message.trim()) {
      return { reply: '' };
    }
    return this.articlesService.chatWithArticle(id, message.trim(), history || [], lang, userId);
  }
}
