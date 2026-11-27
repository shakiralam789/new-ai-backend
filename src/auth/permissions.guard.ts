import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../common/decorators/permissions.decorator.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) return false;

    // SUPER_ADMIN has full bypass privileges across all permissions
    if (user.role === 'SUPER_ADMIN') {
      return true;
    }

    // Check user's assigned custom role permissions
    const userPermissions: string[] = user.customRole?.permissions || [];
    return requiredPermissions.some((perm) => userPermissions.includes(perm));
  }
}
