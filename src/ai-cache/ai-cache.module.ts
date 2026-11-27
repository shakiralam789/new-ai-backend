import { Global, Module } from '@nestjs/common';
import { AiCacheService } from './ai-cache.service.js';
import { AiCacheController } from './ai-cache.controller.js';

@Global()
@Module({
  providers: [AiCacheService],
  controllers: [AiCacheController],
  exports: [AiCacheService],
})
export class AiCacheModule {}
