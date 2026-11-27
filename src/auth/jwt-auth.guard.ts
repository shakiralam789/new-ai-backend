import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import jwt from 'jsonwebtoken';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    private configService: ConfigService,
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
          const secret =
            this.configService.get<string>('JWT_SECRET') ||
            'dev-secret-change-in-production-32chars-min';
          const payload = jwt.verify(token, secret) as any;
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


