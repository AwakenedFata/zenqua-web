export const API_PREFIX = '/api/v1' as const;
export const REQUEST_ID_HEADER = 'x-request-id' as const;

export type AppEnvironment = 'local' | 'test' | 'staging' | 'production';

export interface HealthResponse {
  status: 'ok';
  service: string;
  version: string;
  environment: AppEnvironment;
  timestamp: string;
  uptimeSeconds: number;
  requestId: string;
}

export interface ReadinessResponse extends HealthResponse {
  checks: {
    database: 'up' | 'down';
  };
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    requestId: string;
    timestamp: string;
    details?: ApiErrorDetail[];
  };
}

export function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    v.status === 'ok' &&
    typeof v.service === 'string' &&
    typeof v.version === 'string' &&
    typeof v.environment === 'string' &&
    typeof v.timestamp === 'string' &&
    typeof v.uptimeSeconds === 'number' &&
    typeof v.requestId === 'string'
  );
}
