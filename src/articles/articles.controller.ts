import {
  Controller, Get, Post, Delete, Param, ParseIntPipe, Query, Body, Res, StreamableFile,
  HttpCode, HttpStatus, NotFoundException,
} from '@nestjs/common';
import { createReadStream } from 'node:fs';
import type { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ArticlesService } from './articles.service.js';
import { ArticleSpeechService, SPEECH_CACHE_VERSION } from './article-speech.service.js';
import { SpeechTicketService } from './speech-ticket.service.js';
import { CurrentUser, Public, RateLimit } from '../common/decorators/index.js';
import {
  ArticleFeedbackDto,
  ArticleSpeechPlanQueryDto,
  ArticleSpeechQueryDto,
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
  constructor(
    private readonly articlesService: ArticlesService,
    private readonly speechService: ArticleSpeechService,
    private readonly speechTickets: SpeechTicketService,
  ) {}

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

  /**
   * The sentences and words to read aloud, grouped into audio segments. Needs no AI, so the
   * player can map words to the page right away and fall back to the device voice.
   * Signed-in users only; returns the ticket the audio and timing URLs must carry.
   */
  @RateLimit(120)
  @Get(':id/speech/plan')
  @ApiOperation({ summary: 'Sentences of the read-aloud script, grouped into audio segments (signed-in users)' })
  async getSpeechPlan(
    @Param('id') id: string,
    @Query() query: ArticleSpeechPlanQueryDto,
    @CurrentUser('id') userId: string,
  ) {
    const segments = await this.speechService.getPlan(id, query.lang, query.mode ?? 'summary');
    const ticket = await this.speechTickets.issue(userId, id);
    return { segments, version: SPEECH_CACHE_VERSION, ticket };
  }

  /**
   * One segment of the article read aloud by a Gemini voice (WAV). A segment being generated
   * is streamed as it is produced; the player fetches the next segments while one plays.
   * Audio is generated once per voice, language and text, then served from cache.
   * 503 TTS_UNAVAILABLE means: use the device voice.
   */
  @Public()
  @RateLimit(120)
  @Get(':id/speech/:segment/timing')
  @ApiOperation({ summary: 'When each sentence and word of a speech segment is spoken (seconds)' })
  async getSpeechSegmentTiming(
    @Param('id') id: string,
    @Param('segment', ParseIntPipe) segment: number,
    @Query() query: ArticleSpeechQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.speechTickets.verify(query.t, id);
    const timing = await this.speechService.getSegmentTiming(id, segment, query.voice, query.lang, query.mode ?? 'summary');
    res.set({ 'Cache-Control': 'private, max-age=86400' });
    return timing;
  }

  @Public()
  @RateLimit(120)
  @Get(':id/speech/:segment')
  @ApiOperation({ summary: 'One segment of the article read aloud with an AI voice (audio/wav)' })
  async getSpeechSegment(
    @Param('id') id: string,
    @Param('segment', ParseIntPipe) segment: number,
    @Query() query: ArticleSpeechQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.speechTickets.verify(query.t, id);
    const audio = await this.speechService.openSegmentAudio(id, segment, query.voice, query.lang, query.mode ?? 'summary');
    if ('file' in audio) {
      res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=86400' });
      return new StreamableFile(createReadStream(audio.file));
    }
    // Still being generated: stream it as it arrives (not cacheable, it has no final length yet).
    res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' });
    return new StreamableFile(audio.stream);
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
