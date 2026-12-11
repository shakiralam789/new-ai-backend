import { Module } from '@nestjs/common';
import { ArticlesService } from './articles.service.js';
import { ArticlesController } from './articles.controller.js';
import { ArticleSpeechService } from './article-speech.service.js';
import { AiModule } from '../ai/ai.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { SpeechTicketService } from './speech-ticket.service.js';

@Module({
  imports: [AiModule, AuthModule],
  providers: [ArticlesService, ArticleSpeechService, SpeechTicketService],
  controllers: [ArticlesController],
  exports: [ArticlesService],
})
export class ArticlesModule {}
