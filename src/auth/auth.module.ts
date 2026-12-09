import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtStrategy } from './jwt.strategy.js';
import { jwtModuleOptions } from './jwt-config.js';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => jwtModuleOptions(configService),
    }),
  ],
  providers: [AuthService, JwtStrategy],
  controllers: [AuthController],
  // JwtModule is exported so the global JwtAuthGuard can verify tokens with the same settings.
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
