import { describe, expect, it } from 'vitest';
import { buildSafeCsv, sanitizeCsvCell } from './csv.util.js';

describe('Security-Hardened CSV Builder (DEC-012 Formula-Injection Neutralization)', () => {
  it('neutralizes =, +, -, @, tab, and CR payloads including leading-whitespace variants', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1+2')).toBe("'+1+2");
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3");
    expect(sanitizeCsvCell('@SUM(A1:A5)')).toBe("'@SUM(A1:A5)");
    expect(sanitizeCsvCell('\t=1+1')).toBe("'\t=1+1");
    expect(sanitizeCsvCell('\r=1+1')).toBe('"\'\r=1+1"');
    expect(sanitizeCsvCell('   =HYPERLINK("http://evil.invalid")')).toBe(
      '"\'   =HYPERLINK(""http://evil.invalid"")"',
    );
  });

  it('preserves safe Indonesian labels, commas, and numeric values cleanly per RFC 4180', () => {
    expect(sanitizeCsvCell('Meteran Utama PDAM')).toBe('Meteran Utama PDAM');
    expect(sanitizeCsvCell('412.500')).toBe('412.500');
    expect(sanitizeCsvCell('Catatan, dengan koma')).toBe('"Catatan, dengan koma"');
    expect(sanitizeCsvCell(null)).toBe('');
  });

  it('builds CRLF CSV output and enforces bounded row limit', () => {
    const out = buildSafeCsv(
      ['tanggal', 'catatan'],
      [
        ['2026-12-08', 'Normal'],
        ['2026-12-09', '=EVIL()'],
      ],
      10,
    );
    expect(out.rowCount).toBe(2);
    expect(out.csv).toBe("tanggal,catatan\r\n2026-12-08,Normal\r\n2026-12-09,'=EVIL()\r\n");

    expect(() => buildSafeCsv(['a'], [['1'], ['2'], ['3']], 2)).toThrow(/CSV_ROW_LIMIT_EXCEEDED/);
  });
});
