export type VolumeUnit = 'LITER' | 'CUBIC_METER';

const DECIMAL_INPUT_REGEX = /^\d{1,11}(?:[.,]\d{1,3})?$/;

export function formatIndonesianNumber(
  value: string | number | null | undefined,
  maxFractionDigits = 0,
): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(num);
}

export function formatLiters(
  liters: string | number | null | undefined,
  preferredUnit: VolumeUnit = 'LITER',
): string {
  if (liters === null || liters === undefined || liters === '') return '—';
  const num = typeof liters === 'number' ? liters : Number(liters);
  if (!Number.isFinite(num)) return '—';
  if (preferredUnit === 'CUBIC_METER') {
    const m3 = num / 1000;
    return `${formatIndonesianNumber(m3, 3)} m³`;
  }
  return `${formatIndonesianNumber(num, num % 1 === 0 ? 0 : 1)} L`;
}

export function formatLitersPerDay(litersPerDay: string | number | null | undefined): string {
  if (litersPerDay === null || litersPerDay === undefined || litersPerDay === '') return '—';
  const num = typeof litersPerDay === 'number' ? litersPerDay : Number(litersPerDay);
  if (!Number.isFinite(num)) return '—';
  return `${formatIndonesianNumber(num, num % 1 === 0 ? 0 : 1)} L/hari`;
}

/**
 * Display-only client preview for `m³ <-> L` conversion (server remains authoritative on save per DEC-009).
 */
export function computeCanonicalPreviewLiters(
  rawInput: string,
  unit: VolumeUnit,
): { valid: boolean; normalizedDecimal: string | null; previewLiters: number | null } {
  const trimmed = rawInput.trim();
  if (!trimmed || !DECIMAL_INPUT_REGEX.test(trimmed)) {
    return { valid: false, normalizedDecimal: null, previewLiters: null };
  }
  const normalized = trimmed.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return { valid: false, normalizedDecimal: null, previewLiters: null };
  }
  const liters = unit === 'CUBIC_METER' ? Math.round(num * 1000 * 1000) / 1000 : num;
  return { valid: true, normalizedDecimal: normalized, previewLiters: liters };
}

export function formatTimezoneLabel(iana: string): string {
  switch (iana) {
    case 'Asia/Jakarta':
    case 'Asia/Pontianak':
      return 'WIB (Waktu Indonesia Barat)';
    case 'Asia/Makassar':
      return 'WITA (Waktu Indonesia Tengah)';
    case 'Asia/Jayapura':
      return 'WIT (Waktu Indonesia Timur)';
    default:
      return iana;
  }
}

export function formatShortDateTime(iso: string | null | undefined, iana = 'Asia/Jakarta'): string {
  if (!iso) return 'Belum ada catatan';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    const formatted = new Intl.DateTimeFormat('id-ID', {
      timeZone: iana,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(d);
    const shortZone =
      iana === 'Asia/Jakarta'
        ? 'WIB'
        : iana === 'Asia/Makassar'
          ? 'WITA'
          : iana === 'Asia/Jayapura'
            ? 'WIT'
            : '';
    return shortZone ? `${formatted} ${shortZone}` : formatted;
  } catch {
    return d.toLocaleString('id-ID');
  }
}

export function formatShortDay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

/**
 * Converts an ISO timestamp to `YYYY-MM-DD` in the specified IANA timezone so alert timestamps
 * align cleanly with backend daily series dates.
 */
export function toZonedIsoDate(
  iso: string | null | undefined,
  iana = 'Asia/Jakarta',
): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: iana,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}
