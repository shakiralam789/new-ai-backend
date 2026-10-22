import { Module } from '@nestjs/common';
import { InterestsService } from './interests.service.js';
import { InterestsController } from './interests.controller.js';

@Module({
  providers: [InterestsService],
  controllers: [InterestsController],
  exports: [InterestsService],
})
export class InterestsModule {}
