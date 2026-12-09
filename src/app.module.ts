import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module.js';
import { MailModule } from './mail/mail.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { InterestsModule } from './interests/interests.module.js';
import { SourcesModule } from './sources/sources.module.js';
import { ArticlesModule } from './articles/articles.module.js';
import { IngestionModule } from './ingestion/ingestion.module.js';
import { IndicatorsModule } from './indicators/indicators.module.js';
import { AiCacheModule } from './ai-cache/ai-cache.module.js';
import { AiModule } from './ai/ai.module.js';
import { ProfessionsModule } from './professions/professions.module.js';
import { PermissionsModule } from './permissions/permissions.module.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { RolesGuard } from './auth/roles.guard.js';
import { PermissionsGuard } from './auth/permissions.guard.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Default per-IP limit for every route; sensitive routes set tighter limits with @Throttle.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    MailModule,
    AiCacheModule,
    AuthModule,
    UsersModule,
    InterestsModule,
    SourcesModule,
    ArticlesModule,
    IngestionModule,
    IndicatorsModule,
    AiModule,
    ProfessionsModule,
    PermissionsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule {}
