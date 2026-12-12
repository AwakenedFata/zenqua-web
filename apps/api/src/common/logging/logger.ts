import pino, { type Logger } from 'pino';
import { type ApiConfig } from '../../config/env.schema.js';

export const APP_LOGGER = Symbol('APP_LOGGER');

export function createAppLogger(
  config: Pick<ApiConfig, 'appEnv' | 'logLevel' | 'serviceVersion'>,
): Logger {
  return pino({
    level: config.logLevel,
    base: {
      service: 'zenqua-api',
      env: config.appEnv,
      version: config.serviceVersion,
    },
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'headers.authorization',
        'headers.cookie',
        '*.authorization',
        '*.cookie',
        '*.password',
        '*.*.password',
        '*.token',
        '*.*.token',
        '*.inviteToken',
        '*.*.inviteToken',
        '*.apiKey',
        '*.*.apiKey',
        '*.secret',
        '*.*.secret',
        '*.email',
        '*.*.email',
        '*.content',
        '*.rawContent',
        '*.GROQ_API_KEY',
        '*.DATABASE_URL',
        '*.DIRECT_URL',
      ],
      censor: '[REDACTED]',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}
