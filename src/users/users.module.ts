import { Module } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';
import { PermissionsModule } from '../permissions/permissions.module.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [PermissionsModule, AuthModule],
  providers: [UsersService],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
