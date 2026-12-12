import { describe, expect, it } from 'vitest';
import {
  computeCanonicalPreviewLiters,
  formatLiters,
  formatLitersPerDay,
  formatTimezoneLabel,
} from './format';

describe('apps/web formatting helpers', () => {
  it('computes decimal-safe preview liters for m3 and liter inputs including Indonesian comma', () => {
    expect(computeCanonicalPreviewLiters('125,450', 'CUBIC_METER')).toEqual({
      valid: true,
      normalizedDecimal: '125.450',
      previewLiters: 125450,
    });
    expect(computeCanonicalPreviewLiters('125.45', 'CUBIC_METER')).toEqual({
      valid: true,
      normalizedDecimal: '125.45',
      previewLiters: 125450,
    });
    expect(computeCanonicalPreviewLiters('420', 'LITER')).toEqual({
      valid: true,
      normalizedDecimal: '420',
      previewLiters: 420,
    });
    expect(computeCanonicalPreviewLiters('-10', 'LITER').valid).toBe(false);
    expect(computeCanonicalPreviewLiters('abc', 'CUBIC_METER').valid).toBe(false);
  });

  it('formats volume display according to user preferred unit', () => {
    expect(formatLiters('1245.5')).toBe('1.245,5 L');
    expect(formatLiters('1500', 'LITER')).toBe('1.500 L');
    expect(formatLiters('1500', 'CUBIC_METER')).toBe('1,5 m³');
    expect(formatLitersPerDay('412')).toBe('412 L/hari');
  });

  it('renders plain Indonesian timezone labels without raw IANA jargon', () => {
    expect(formatTimezoneLabel('Asia/Jakarta')).toBe('WIB (Waktu Indonesia Barat)');
    expect(formatTimezoneLabel('Asia/Makassar')).toBe('WITA (Waktu Indonesia Tengah)');
    expect(formatTimezoneLabel('Asia/Jayapura')).toBe('WIT (Waktu Indonesia Timur)');
  });
});
