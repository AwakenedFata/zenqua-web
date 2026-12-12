import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { COPY_CATALOG_ID, t } from './index.js';

const FORBIDDEN_JARGON = [
  /\bcanonical\b/i,
  /\bbaseline\b/i,
  /\binterval\b/i,
  /\bUSABLE\b/,
  /\bREADY\b/,
  /\bINSUFFICIENT\b/,
  /\bRBAC\b/,
  /\bPII\b/,
  /HTTP 429/i,
  /\bGroq\b/i,
  /\bWebGL\b/i,
  /DEC-\d+/,
  /\bTerukur\b/,
  /\bEstimasi\b/,
  /\bPrakiraan\b/i,
  /Mode Hemat Daya/i,
  /Efek Tenang/i,
  /Simpan Pembacaan/i,
  /Ekspor CSV/i,
  /Sub-meter/i,
  /Bukti Perhitungan/i,
  /pipa bocor terdeteksi/i,
];

describe('@zenqua/copy-catalog (Single Authoritative Glossary)', () => {
  it('stays 100% synchronized with canonical id.json shared with Flutter', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const jsonPath = resolve(here, '..', 'id.json');
    const jsonContent = JSON.parse(readFileSync(jsonPath, 'utf8')) as Record<string, string>;
    expect(COPY_CATALOG_ID).toEqual(jsonContent);
  });

  it('interpolates placeholders cleanly and preserves mandatory PRD/DEC tags', () => {
    expect(t('baseline.progress', { count: 4 })).toBe('Pola normal: 4 dari 7 catatan');
    expect(t('measurement.dailyEstimateDays', { days: 3 })).toBe(
      'Perkiraan Harian (rata-rata 3 hari)',
    );
    expect(t('invite.demoModeTag')).toBe('[DEMO MODE — Email Not Sent]');
    expect(t('powerSaver.toggleLabel')).toBe('Hemat Baterai');
    expect(t('anomaly.statusLabel')).toBe('Pemakaian tidak biasa (kemungkinan anomali)');
  });

  it('contains zero developer jargon or retired copy variants across every string', () => {
    for (const [key, value] of Object.entries(COPY_CATALOG_ID)) {
      for (const pattern of FORBIDDEN_JARGON) {
        expect(
          value,
          `Copy key "${key}" matched forbidden pattern ${pattern.toString()}`,
        ).not.toMatch(pattern);
      }
    }
  });
});
