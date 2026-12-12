import { BadRequestException, UnprocessableEntityException } from '@nestjs/common';
import { type ApiErrorDetail } from '@zenqua/api-contract';
import { z, type ZodType } from 'zod';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates YYYY-MM-DD format AND real UTC calendar round-trip (rejects 2026-02-30, 2026-99-99, etc.).
 */
export function isValidIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const parts = value.split('-').map(Number);
  const year = parts[0]!;
  const month = parts[1]!;
  const day = parts[2]!;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() + 1 === month && dt.getUTCDate() === day;
}

export const isoDateSchema = z
  .string()
  .regex(ISO_DATE_REGEX, 'Must be YYYY-MM-DD')
  .refine(isValidIsoCalendarDate, { message: 'Must be a valid calendar date (YYYY-MM-DD)' });

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function assertUuid(value: unknown, fieldName: string): string {
  if (!isValidUuid(value)) {
    throw new BadRequestException({
      code: 'BAD_REQUEST',
      message: `Invalid UUID format for ${fieldName}`,
    });
  }
  return value.toLowerCase();
}

export function parseSchema<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details: ApiErrorDetail[] = result.error.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join('.') : 'body',
      message: issue.message,
    }));
    throw new UnprocessableEntityException({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details,
    });
  }
  return result.data;
}

export function assertValidIanaTimezone(timezone: string): string {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return timezone;
  } catch {
    throw new UnprocessableEntityException({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: [
        { field: 'timezone', message: 'Must be a valid IANA timezone (e.g. Asia/Jakarta)' },
      ],
    });
  }
}
