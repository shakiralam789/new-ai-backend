import { Module, forwardRef } from '@nestjs/common';
import { InterestsService } from './interests.service.js';
import { InterestsController } from './interests.controller.js';
import { IngestionModule } from '../ingestion/ingestion.module.js';

@Module({
  imports: [forwardRef(() => IngestionModule)],
  providers: [InterestsService],
  controllers: [InterestsController],
  exports: [InterestsService],
})
export class InterestsModule {}
