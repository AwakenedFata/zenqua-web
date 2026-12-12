import 'reflect-metadata';
import { type IncomingMessage } from 'node:http';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { REQUEST_ID_HEADER } from '@zenqua/api-contract';
import { AppModule } from './app.module.js';
import { SafeHttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { createAppLogger } from './common/logging/logger.js';
import { sanitizeRequestId } from './common/logging/request-id.js';
import { type ApiConfig } from './config/env.schema.js';
import { type DatabaseService } from './database/database.service.js';

export interface CreateAppOptions {
  databaseOverride?: DatabaseService;
  enableRateLimit?: boolean;
}

export async function createApp(
  config: ApiConfig,
  options: CreateAppOptions = {},
): Promise<NestFastifyApplication> {
  const logger = createAppLogger(config);

  const adapter = new FastifyAdapter({
    logger: false,
    genReqId: (req: IncomingMessage) => sanitizeRequestId(req.headers[REQUEST_ID_HEADER]),
    trustProxy: config.appEnv === 'staging' || config.appEnv === 'production',
  });

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register({
      config,
      logger,
      databaseOverride: options.databaseOverride,
    }),
    adapter,
    {
      logger: config.logLevel === 'silent' ? false : ['error', 'warn', 'log'],
    },
  );

  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new SafeHttpExceptionFilter(logger));
  app.enableShutdownHooks();

  const fastify = app.getHttpAdapter().getInstance();

  await fastify.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });

  await fastify.register(cors, {
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', REQUEST_ID_HEADER],
    exposedHeaders: [REQUEST_ID_HEADER],
  });

  const shouldEnableRateLimit = options.enableRateLimit ?? config.appEnv !== 'test';
  if (shouldEnableRateLimit) {
    await fastify.register(rateLimit, {
      max: 120,
      timeWindow: '1 minute',
      errorResponseBuilder: (req, context) => ({
        error: {
          code: 'RATE_LIMITED',
          message: `Too many requests. Retry after ${Math.ceil(context.ttl / 1000)}s.`,
          requestId: String(req.id ?? 'unknown'),
          timestamp: new Date().toISOString(),
        },
      }),
    });
  }

  fastify.addHook('onSend', async (request, reply, payload) => {
    reply.header(REQUEST_ID_HEADER, String(request.id));
    return payload;
  });

  fastify.addHook('onResponse', async (request, reply) => {
    const pathname = request.url.split('?')[0] ?? request.url;
    logger.info(
      {
        event: 'http_request_completed',
        entryPoint: 'http_api',
        requestId: String(request.id),
        method: request.method,
        url: pathname,
        statusCode: reply.statusCode,
        durationMs: Number(reply.elapsedTime.toFixed(2)),
      },
      'HTTP request completed',
    );
  });

  return app;
}
