import { UnprocessableEntityException } from '@nestjs/common';
import { type VolumeUnit } from '../../generated/prisma/enums.js';

const DECIMAL_3_PATTERN = /^\d{1,11}(?:\.\d{1,3})?$/;
const MAX_CANONICAL_SCALED = 99_999_999_999_999n; // DECIMAL(14,3) ceiling: 99,999,999,999.999

export interface ConvertedVolume {
  rawValue: string;
  rawUnit: VolumeUnit;
  canonicalLiters: string;
}

export function parseNonNegativeDecimalToScaled(
  input: string | number,
  fieldName = 'rawValue',
): bigint {
  const normalized = typeof input === 'number' ? input.toString() : input.trim();
  if (!DECIMAL_3_PATTERN.test(normalized)) {
    throw new UnprocessableEntityException({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: [
        {
          field: fieldName,
          message: 'Must be a non-negative decimal with up to 3 fractional digits',
        },
      ],
    });
  }

  const [wholePart = '0', fracPart = ''] = normalized.split('.');
  const paddedFrac = fracPart.padEnd(3, '0');
  return BigInt(wholePart) * 1000n + BigInt(paddedFrac);
}

export function formatScaledDecimal(scaled: bigint): string {
  const negative = scaled < 0n;
  const abs = negative ? -scaled : scaled;
  const whole = abs / 1000n;
  const frac = (abs % 1000n).toString().padStart(3, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`;
}

export function toCanonicalLiters(
  rawInput: string | number,
  rawUnit: VolumeUnit,
  fieldName = 'rawValue',
): ConvertedVolume {
  const rawScaled = parseNonNegativeDecimalToScaled(rawInput, fieldName);
  const canonicalScaled = rawUnit === 'CUBIC_METER' ? rawScaled * 1000n : rawScaled;

  if (canonicalScaled > MAX_CANONICAL_SCALED) {
    throw new UnprocessableEntityException({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: [{ field: fieldName, message: 'Converted liter value exceeds DECIMAL(14,3) limit' }],
    });
  }

  return {
    rawValue: formatScaledDecimal(rawScaled),
    rawUnit,
    canonicalLiters: formatScaledDecimal(canonicalScaled),
  };
}

export function compareDecimalStrings(a: string, b: string): -1 | 0 | 1 {
  const scaledA = parseNonNegativeDecimalToScaled(a, 'a');
  const scaledB = parseNonNegativeDecimalToScaled(b, 'b');
  if (scaledA < scaledB) return -1;
  if (scaledA > scaledB) return 1;
  return 0;
}
