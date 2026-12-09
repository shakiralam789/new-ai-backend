import {
  Controller, Get, Post, Delete, Param, Query, Body,
  HttpCode, HttpStatus, NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ArticlesService } from './articles.service.js';
import { CurrentUser, Public, RateLimit } from '../common/decorators/index.js';
import {
  ArticleFeedbackDto,
  ChatWithArticleDto,
  RecordReadDto,
  TranslateArticleDto,
} from './dto/articles.dto.js';

/** Parses a positive integer query param, clamped to [1, max]; falls back on junk input. */
function toPositiveInt(value: string | undefined, fallback: number, max = Number.MAX_SAFE_INTEGER): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : fallback;
}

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
    @Query('topic') topic?: string,
    @Query('sourceId') sourceId?: string,
    @Query('search') search?: string,
    @Query('lang') lang?: string,
    @Query('date') date?: string,
  ) {
    return this.articlesService.findAll({
      page: toPositiveInt(page, 1),
      limit: toPositiveInt(limit, 20, 100),
      // Public listing only ever shows published articles.
      status: 'PUBLISHED',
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
      page: toPositiveInt(page, 1),
      limit: toPositiveInt(limit, 30, 100),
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
      toPositiveInt(page, 1),
      toPositiveInt(limit, 50, 100),
      lang,
    );
  }

  @Public()
  @RateLimit(60)
  @Get(':id')
  @ApiOperation({ summary: 'Get article by ID with analysis' })
  async findOne(@Param('id') id: string) {
    const article = await this.articlesService.findById(id);
    if (article.status !== 'PUBLISHED') {
      throw new NotFoundException('Article not found');
    }
    return article;
  }

  @Public()
  @RateLimit(20)
  @Post(':id/translate')
  @ApiOperation({ summary: 'Translate article content and dossier to Bengali or target language' })
  async translateArticle(
    @Param('id') id: string,
    @Body() body: TranslateArticleDto,
    @CurrentUser('id') userId?: string,
  ) {
    return this.articlesService.translateArticle(id, body.targetLang || 'bn', userId);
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
    @Body() body: ArticleFeedbackDto,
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
    @Body() body: RecordReadDto,
  ) {
    return this.articlesService.recordReading(userId, articleId, body.durationSecs);
  }

  @Public()
  @RateLimit(30)
  @Get(':id/strategic-questions')
  @ApiOperation({ summary: 'Get AI analyzed 2 news-specific questions and answers' })
  async getStrategicQuestions(
    @Param('id') id: string,
    @Query('lang') lang = 'en',
  ) {
    return this.articlesService.getStrategicQuestions(id, lang);
  }

  @Public()
  @RateLimit(10)
  @Post(':id/chat')
  @ApiOperation({ summary: 'Chat with AI about the article' })
  async chatWithArticle(
    @Param('id') id: string,
    @Body() body: ChatWithArticleDto,
    @CurrentUser('id') userId?: string,
  ) {
    const message = body.message.trim();
    if (!message) {
      return { reply: '' };
    }
    return this.articlesService.chatWithArticle(id, message, body.history || [], body.lang || 'en', userId);
  }
}
