import { Controller, Get, Inject, Req, ServiceUnavailableException } from '@nestjs/common';
import { type HealthResponse, type ReadinessResponse } from '@zenqua/api-contract';
import { type FastifyRequest } from 'fastify';
import { API_CONFIG, type ApiConfig } from '../../config/env.schema.js';
import { DatabaseService } from '../../database/database.service.js';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(DatabaseService) private readonly database: DatabaseService,
  ) {}

  @Get()
  getLiveness(@Req() req: FastifyRequest): HealthResponse {
    return {
      status: 'ok',
      service: 'zenqua-api',
      version: this.config.serviceVersion,
      environment: this.config.appEnv,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Number(process.uptime().toFixed(2)),
      requestId: String(req.id),
    };
  }

  @Get('ready')
  async getReadiness(@Req() req: FastifyRequest): Promise<ReadinessResponse> {
    const dbReady = await this.database.ping();
    if (!dbReady) {
      throw new ServiceUnavailableException({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database connection is not ready',
      });
    }

    return {
      ...this.getLiveness(req),
      checks: {
        database: 'up',
      },
    };
  }
}
