import { Module } from '@nestjs/common';
import { SourcesService } from './sources.service.js';
import { SourcesController } from './sources.controller.js';
import { PublicSourcesController } from './public-sources.controller.js';

@Module({
  providers: [SourcesService],
  controllers: [SourcesController, PublicSourcesController],
  exports: [SourcesService],
})
export class SourcesModule {}
