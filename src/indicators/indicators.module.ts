import { Module } from '@nestjs/common';
import { IndicatorsService } from './indicators.service.js';
import { IndicatorsController } from './indicators.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [IndicatorsController],
  providers: [IndicatorsService],
  exports: [IndicatorsService],
})
export class IndicatorsModule {}
