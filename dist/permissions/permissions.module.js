var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PermissionsService } from './permissions.service.js';
import { PermissionsController } from './permissions.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
let PermissionsModule = class PermissionsModule {
};
PermissionsModule = __decorate([
    Module({
        imports: [
            PrismaModule,
            JwtModule.registerAsync({
                imports: [ConfigModule],
                inject: [ConfigService],
                useFactory: (configService) => ({
                    secret: configService.get('JWT_SECRET') || 'dev-secret-change-in-production-32chars-min',
                    signOptions: {
                        expiresIn: (configService.get('JWT_EXPIRES_IN') || '7d'),
                    },
                }),
            }),
        ],
        controllers: [PermissionsController],
        providers: [PermissionsService],
        exports: [PermissionsService],
    })
], PermissionsModule);
export { PermissionsModule };
//# sourceMappingURL=permissions.module.js.map