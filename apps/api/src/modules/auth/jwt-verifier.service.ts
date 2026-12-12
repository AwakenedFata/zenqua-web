import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { type Logger } from 'pino';
import { APP_LOGGER } from '../../common/logging/logger.js';
import { isValidUuid } from '../../common/validation/zod.js';
import { API_CONFIG, type ApiConfig } from '../../config/env.schema.js';

export interface AuthUser {
  userId: string;
  email: string | null;
  role: string;
}

@Injectable()
export class JwtVerifierService {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {
    this.jwks = createRemoteJWKSet(new URL(config.supabaseJwksUrl), {
      cacheMaxAge: 600_000,
      cooldownDuration: 30_000,
    });
  }

  async verifyBearerToken(token: string, requestId = 'unknown'): Promise<AuthUser> {
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.config.supabaseJwtIssuer,
        audience: this.config.supabaseJwtAudience,
        algorithms: ['ES256', 'RS256', 'EdDSA'],
      });

      if (!isValidUuid(payload.sub)) {
        this.logRejected(requestId, 'invalid_sub_uuid');
        throw new UnauthorizedException({
          code: 'UNAUTHORIZED',
          message: 'Invalid authentication token',
        });
      }

      const email = typeof payload.email === 'string' ? payload.email : null;
      const role = typeof payload.role === 'string' ? payload.role : 'authenticated';

      return {
        userId: payload.sub.toLowerCase(),
        email,
        role,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      this.logRejected(requestId, error instanceof Error ? error.name : 'unknown');
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired authentication token',
      });
    }
  }

  private logRejected(requestId: string, reason: string): void {
    this.logger.warn(
      {
        event: 'auth_jwt_rejected',
        entryPoint: 'http_api',
        requestId,
        reason,
      },
      'JWT verification failed closed',
    );
  }
}
