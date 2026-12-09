import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { JwtPayload } from './jwt-config.js';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    private jwtService: JwtService,
  ) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      // Even if route is @Public(), if client sent Authorization header, decode user and attach to request
      const req = context.switchToHttp().getRequest();
      const authHeader = req.headers?.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        try {
          const payload = this.jwtService.verify<JwtPayload>(token);
          if (payload && payload.sub) {
            req.user = { id: payload.sub, email: payload.email, role: payload.role };
          }
        } catch {
          // Token invalid or expired, continue as unauthenticated guest
        }
      }
      return true;
    }

    return super.canActivate(context);
  }
}


