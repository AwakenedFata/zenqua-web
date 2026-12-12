import { describe, expect, it } from 'vitest';
import { compareDecimalStrings, toCanonicalLiters } from './volume.util.js';

describe('volume.util (DEC-009 decimal-safe conversion)', () => {
  it('converts CUBIC_METER to canonical liters (1 m3 = 1,000 L) with zero floating-point drift', () => {
    expect(toCanonicalLiters('142.345', 'CUBIC_METER')).toEqual({
      rawValue: '142.345',
      rawUnit: 'CUBIC_METER',
      canonicalLiters: '142345.000',
    });

    // Classic IEEE-754 float trap: 0.1 + 0.2 or 19.99 * 1000
    expect(toCanonicalLiters('0.105', 'CUBIC_METER').canonicalLiters).toBe('105.000');
    expect(toCanonicalLiters('19.99', 'CUBIC_METER').canonicalLiters).toBe('19990.000');
  });

  it('preserves LITER inputs to 3 decimal places', () => {
    expect(toCanonicalLiters(450.5, 'LITER')).toEqual({
      rawValue: '450.500',
      rawUnit: 'LITER',
      canonicalLiters: '450.500',
    });
  });

  it('rejects negative values and more than 3 fractional digits', () => {
    expect(() => toCanonicalLiters('-5', 'LITER')).toThrow();
    expect(() => toCanonicalLiters('12.3456', 'CUBIC_METER')).toThrow();
  });

  it('compares decimal strings accurately without float rounding', () => {
    expect(compareDecimalStrings('142500.000', '142499.999')).toBe(1);
    expect(compareDecimalStrings('142500.000', '142500.000')).toBe(0);
    expect(compareDecimalStrings('10.000', '142500.000')).toBe(-1);
  });
});
