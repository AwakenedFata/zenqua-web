import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { type AuthenticatedFastifyRequest } from './auth.guard.js';
import { type AuthUser } from './jwt-verifier.service.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    if (!req.authUser) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }
    return req.authUser;
  },
);
