import { Module } from '@nestjs/common';
import { ProfessionsService } from './professions.service.js';
import { ProfessionsController } from './professions.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [ProfessionsController],
  providers: [ProfessionsService],
  exports: [ProfessionsService],
})
export class ProfessionsModule {}
