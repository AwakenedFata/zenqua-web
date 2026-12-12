/**
 * Security-hardened CSV builder (DEC-012):
 * - Neutralizes spreadsheet formula injection (=, +, -, @, \t, \r, including after leading whitespace)
 * - Enforces RFC 4180 quoting and bounded row caps
 */

const FORMULA_TRIGGER_REGEX = /^[\s\uFEFF]*[=+\-@\t\r]/;

export function sanitizeCsvCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let text = String(raw);
  // Normalize embedded CR/LF safely inside quoted cells
  text = text.replace(/\r\n/g, '\n');

  if (FORMULA_TRIGGER_REGEX.test(text)) {
    text = `'${text}`;
  }

  const needsQuoting = /[",\n\r]/.test(text);
  if (!needsQuoting) {
    return text;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export interface CsvBuildResult {
  csv: string;
  rowCount: number;
}

export function buildSafeCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
  maxRows = 5000,
): CsvBuildResult {
  if (rows.length > maxRows) {
    throw new Error(`CSV_ROW_LIMIT_EXCEEDED:${rows.length}:${maxRows}`);
  }
  const lines: string[] = [headers.map((h) => sanitizeCsvCell(h)).join(',')];
  for (const row of rows) {
    lines.push(row.map((cell) => sanitizeCsvCell(cell)).join(','));
  }
  return {
    csv: `${lines.join('\r\n')}\r\n`,
    rowCount: rows.length,
  };
}
