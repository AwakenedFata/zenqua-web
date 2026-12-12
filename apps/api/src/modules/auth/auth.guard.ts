import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { type AuthUser, JwtVerifierService } from './jwt-verifier.service.js';

export interface AuthenticatedFastifyRequest extends FastifyRequest {
  authUser?: AuthUser;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(JwtVerifierService) private readonly verifier: JwtVerifierService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Missing bearer authentication token',
      });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (token.length === 0) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Empty bearer authentication token',
      });
    }

    request.authUser = await this.verifier.verifyBearerToken(
      token,
      String(request.id ?? 'unknown'),
    );
    return true;
  }
}
