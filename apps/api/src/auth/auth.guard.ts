import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type AuthedRequest, IS_PUBLIC } from '../common/decorators.js';
import { AuthService } from './auth.service.js';
import { SESSION_COOKIE } from './tokens.js';

/**
 * Global guard: every route needs a valid session cookie unless it is marked @Public().
 * On public routes a valid cookie still populates req.user (used by /auth/logout).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    const found = typeof token === 'string' && token ? await this.auth.userForToken(token) : null;
    if (found) {
      req.user = found.user;
      req.sessionId = found.sessionId;
    }
    if (isPublic || found) return true;
    throw new UnauthorizedException('Sign in to continue');
  }
}
