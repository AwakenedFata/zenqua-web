import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { type ApiErrorDetail, type ErrorResponse } from '@zenqua/api-contract';
import { type FastifyReply, type FastifyRequest } from 'fastify';
import { type Logger } from 'pino';

export interface SafeErrorInput {
  statusCode: number;
  code: string;
  message: string;
  requestId: string;
  details?: ApiErrorDetail[];
}

const STATUS_TO_CODE: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMITED',
  503: 'SERVICE_UNAVAILABLE',
};

export function formatSafeErrorResponse(input: SafeErrorInput): ErrorResponse {
  const safeMessage =
    input.statusCode >= 500 && input.statusCode !== 503 ? 'Internal server error' : input.message;

  const errorBody: ErrorResponse['error'] = {
    code: input.code,
    message: safeMessage,
    requestId: input.requestId,
    timestamp: new Date().toISOString(),
  };

  if (input.details && input.details.length > 0 && input.statusCode < 500) {
    errorBody.details = input.details;
  }

  return { error: errorBody };
}

@Catch()
export class SafeHttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<FastifyRequest>();
    const reply = ctx.getResponse<FastifyReply>();
    const requestId = String(request.id ?? 'unknown');

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'Internal server error';
    let details: ApiErrorDetail[] | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      code = STATUS_TO_CODE[statusCode] ?? 'HTTP_ERROR';
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const record = body as Record<string, unknown>;
        if (typeof record.code === 'string') code = record.code;
        if (typeof record.message === 'string') {
          message = record.message;
        } else if (Array.isArray(record.message)) {
          message = 'Validation failed';
          details = record.message.map((item) => ({
            field: 'request',
            message: String(item),
          }));
        }
        if (!details && Array.isArray(record.details)) {
          details = record.details as ApiErrorDetail[];
        }
        if (
          statusCode === HttpStatus.TOO_MANY_REQUESTS &&
          typeof record.retryAfterSeconds === 'number' &&
          Number.isFinite(record.retryAfterSeconds)
        ) {
          void reply.header(
            'retry-after',
            String(Math.max(1, Math.ceil(record.retryAfterSeconds))),
          );
        }
      }
    } else {
      this.logger.error(
        {
          requestId,
          method: request.method,
          url: request.url,
          err:
            exception instanceof Error
              ? { name: exception.name, message: exception.message }
              : exception,
        },
        'Unhandled server exception',
      );
    }

    const payload = formatSafeErrorResponse({
      statusCode,
      code,
      message,
      requestId,
      details,
    });

    void reply.status(statusCode).send(payload);
  }
}
