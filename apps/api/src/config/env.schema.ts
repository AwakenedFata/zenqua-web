import { z } from 'zod';
import { type AppEnvironment } from '@zenqua/api-contract';

const rawEnvSchema = z.object({
  APP_ENV: z.enum(['local', 'test', 'staging', 'production']).default('local'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().min(1).default('0.0.0.0'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine((val) => val.startsWith('postgresql://') || val.startsWith('postgres://'), {
      message: 'DATABASE_URL must be a PostgreSQL connection string (postgresql:// or postgres://)',
    }),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  DB_POOL_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(30000),
  DB_POOL_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(5000),
  SUPABASE_JWT_ISSUER: z
    .string()
    .url()
    .default('https://replace-with-your-project.supabase.co/auth/v1'),
  SUPABASE_JWKS_URL: z
    .string()
    .url()
    .default('https://replace-with-your-project.supabase.co/auth/v1/.well-known/jwks.json'),
  SUPABASE_JWT_AUDIENCE: z.string().min(1).default('authenticated'),
  SMTP_CONFIGURED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  AI_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  GROQ_API_KEY: z.string().default(''),
  GROQ_BASE_URL: z.string().url().default('https://api.groq.com/openai/v1'),
  GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-20b'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(15000),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(128).max(2048).default(768),
  AI_MAX_USER_MESSAGE_CHARS: z.coerce.number().int().min(50).max(2000).default(600),
  AI_HISTORY_WINDOW_MESSAGES: z.coerce.number().int().min(0).max(20).default(6),
  AI_USER_RATE_LIMIT_PER_HOUR: z.coerce.number().int().min(1).max(200).default(15),
  AI_HOUSEHOLD_DAILY_BUDGET: z.coerce.number().int().min(1).max(500).default(30),
  AI_DAILY_BUDGET_REQUESTS: z.coerce.number().int().min(1).max(10000).default(200),
  AI_MAX_CONCURRENT_REQUESTS: z.coerce.number().int().min(1).max(20).default(3),
  AI_CIRCUIT_BREAKER_THRESHOLD: z.coerce.number().int().min(1).max(10).default(3),
  AI_CIRCUIT_BREAKER_COOLDOWN_MS: z.coerce.number().int().min(1000).max(600000).default(60000),
  ANOMALY_RELATIVE_MULTIPLIER: z.coerce.number().min(1.1).max(10).default(1.5),
  ANOMALY_MIN_ABSOLUTE_DELTA_LPD: z.coerce.number().min(1).max(10000).default(100),
  ANOMALY_REQUIRED_BASELINE_INTERVALS: z.coerce.number().int().min(3).max(30).default(7),
  CSV_EXPORT_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  CSV_EXPORT_MAX_DAYS: z.coerce.number().int().min(1).max(730).default(365),
  CSV_EXPORT_MAX_ROWS: z.coerce.number().int().min(10).max(20000).default(5000),
  CSV_EXPORT_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(120).default(10),
});

export interface ApiConfig {
  appEnv: AppEnvironment;
  nodeEnv: 'development' | 'test' | 'production';
  apiHost: string;
  apiPort: number;
  corsOrigins: string[];
  logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  databaseUrl: string;
  dbPoolMax: number;
  dbPoolIdleTimeoutMs: number;
  dbPoolConnectionTimeoutMs: number;
  supabaseJwtIssuer: string;
  supabaseJwksUrl: string;
  supabaseJwtAudience: string;
  smtpConfigured: boolean;
  aiEnabled: boolean;
  groqApiKey: string;
  groqBaseUrl: string;
  groqModel: string;
  aiTimeoutMs: number;
  aiMaxOutputTokens: number;
  aiMaxUserMessageChars: number;
  aiHistoryWindowMessages: number;
  aiUserRateLimitPerHour: number;
  aiHouseholdDailyBudget: number;
  aiDailyBudgetRequests: number;
  aiMaxConcurrentRequests: number;
  aiCircuitBreakerThreshold: number;
  aiCircuitBreakerCooldownMs: number;
  anomalyRelativeMultiplier: number;
  anomalyMinAbsoluteDeltaLpd: number;
  anomalyRequiredBaselineIntervals: number;
  csvExportEnabled: boolean;
  csvExportMaxDays: number;
  csvExportMaxRows: number;
  csvExportRateLimitPerMin: number;
  serviceVersion: string;
}

export const API_CONFIG = Symbol('API_CONFIG');

export function isUsableGroqKey(key: string): boolean {
  const trimmed = key.trim();
  if (trimmed.length < 10) return false;
  if (trimmed.includes('replace-with') || trimmed.includes('REPLACE_ME')) return false;
  return true;
}

export function parseApiEnv(envSource: Record<string, string | undefined>): ApiConfig {
  // Support managed PaaS hosts (Railway, Render, Fly.io) that inject `PORT` when `API_PORT` is unset
  const normalizedSource: Record<string, string | undefined> = {
    ...envSource,
    API_PORT: envSource.API_PORT || envSource.PORT || undefined,
  };
  const parsed = rawEnvSchema.parse(normalizedSource);
  const corsOrigins = parsed.WEB_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (corsOrigins.length === 0) {
    throw new Error('CORS configuration requires at least one allowed WEB_ORIGIN');
  }

  if (parsed.APP_ENV === 'staging' || parsed.APP_ENV === 'production') {
    if (corsOrigins.includes('*')) {
      throw new Error('Wildcard CORS origin (*) is forbidden in staging and production');
    }

    const strictHttpsUrls: Array<[string, string]> = [
      ['SUPABASE_JWT_ISSUER', parsed.SUPABASE_JWT_ISSUER],
      ['SUPABASE_JWKS_URL', parsed.SUPABASE_JWKS_URL],
      ['GROQ_BASE_URL', parsed.GROQ_BASE_URL],
    ];

    for (const [envName, rawUrl] of strictHttpsUrls) {
      const url = new URL(rawUrl);
      if (url.protocol !== 'https:') {
        throw new Error(`${envName} must use https:// in ${parsed.APP_ENV}`);
      }
      if (
        url.hostname.includes('replace-with') ||
        url.hostname === 'localhost' ||
        url.hostname === '127.0.0.1' ||
        url.hostname === '::1'
      ) {
        throw new Error(
          `${envName} cannot use a placeholder or loopback host in ${parsed.APP_ENV}`,
        );
      }
    }
  }

  return {
    appEnv: parsed.APP_ENV,
    nodeEnv: parsed.NODE_ENV,
    apiHost: parsed.API_HOST,
    apiPort: parsed.API_PORT,
    corsOrigins,
    logLevel: parsed.LOG_LEVEL,
    databaseUrl: parsed.DATABASE_URL,
    dbPoolMax: parsed.DB_POOL_MAX,
    dbPoolIdleTimeoutMs: parsed.DB_POOL_IDLE_TIMEOUT_MS,
    dbPoolConnectionTimeoutMs: parsed.DB_POOL_CONNECTION_TIMEOUT_MS,
    supabaseJwtIssuer: parsed.SUPABASE_JWT_ISSUER,
    supabaseJwksUrl: parsed.SUPABASE_JWKS_URL,
    supabaseJwtAudience: parsed.SUPABASE_JWT_AUDIENCE,
    smtpConfigured: parsed.SMTP_CONFIGURED,
    aiEnabled: parsed.AI_ENABLED,
    groqApiKey: parsed.GROQ_API_KEY.trim(),
    groqBaseUrl: parsed.GROQ_BASE_URL.replace(/\/+$/, ''),
    groqModel: parsed.GROQ_MODEL.trim(),
    aiTimeoutMs: parsed.AI_TIMEOUT_MS,
    aiMaxOutputTokens: parsed.AI_MAX_OUTPUT_TOKENS,
    aiMaxUserMessageChars: parsed.AI_MAX_USER_MESSAGE_CHARS,
    aiHistoryWindowMessages: parsed.AI_HISTORY_WINDOW_MESSAGES,
    aiUserRateLimitPerHour: parsed.AI_USER_RATE_LIMIT_PER_HOUR,
    aiHouseholdDailyBudget: parsed.AI_HOUSEHOLD_DAILY_BUDGET,
    aiDailyBudgetRequests: parsed.AI_DAILY_BUDGET_REQUESTS,
    aiMaxConcurrentRequests: parsed.AI_MAX_CONCURRENT_REQUESTS,
    aiCircuitBreakerThreshold: parsed.AI_CIRCUIT_BREAKER_THRESHOLD,
    aiCircuitBreakerCooldownMs: parsed.AI_CIRCUIT_BREAKER_COOLDOWN_MS,
    anomalyRelativeMultiplier: parsed.ANOMALY_RELATIVE_MULTIPLIER,
    anomalyMinAbsoluteDeltaLpd: parsed.ANOMALY_MIN_ABSOLUTE_DELTA_LPD,
    anomalyRequiredBaselineIntervals: parsed.ANOMALY_REQUIRED_BASELINE_INTERVALS,
    csvExportEnabled: parsed.CSV_EXPORT_ENABLED,
    csvExportMaxDays: parsed.CSV_EXPORT_MAX_DAYS,
    csvExportMaxRows: parsed.CSV_EXPORT_MAX_ROWS,
    csvExportRateLimitPerMin: parsed.CSV_EXPORT_RATE_LIMIT_PER_MIN,
    serviceVersion: '0.8.0-rc1',
  };
}
