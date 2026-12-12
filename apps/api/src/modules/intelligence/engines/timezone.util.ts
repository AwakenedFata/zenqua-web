export const MS_PER_DAY = 86_400_000;

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_CACHED_TZ_FORMATTERS = 64;
const tzFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getCachedTimeZoneFormatter(timeZone: string): Intl.DateTimeFormat {
  const existing = tzFormatterCache.get(timeZone);
  if (existing) return existing;

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  if (tzFormatterCache.size >= MAX_CACHED_TZ_FORMATTERS) {
    const firstKey = tzFormatterCache.keys().next().value;
    if (firstKey !== undefined) tzFormatterCache.delete(firstKey);
  }
  tzFormatterCache.set(timeZone, formatter);
  return formatter;
}

function getTimeZoneParts(date: Date, timeZone: string) {
  const formatter = getCachedTimeZoneFormatter(timeZone);
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour === '24' ? '0' : map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

function getTimeZoneOffsetMs(utcDate: Date, timeZone: string): number {
  const p = getTimeZoneParts(utcDate, timeZone);
  const asUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const flooredUtcMs = Math.floor(utcDate.getTime() / 1000) * 1000;
  return asUtcMs - flooredUtcMs;
}

export function formatDateInTimeZone(date: Date, timeZone: string): string {
  const p = getTimeZoneParts(date, timeZone);
  const y = String(p.year).padStart(4, '0');
  const m = String(p.month).padStart(2, '0');
  const d = String(p.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  if (!DATE_ONLY_REGEX.test(dateStr)) {
    throw new Error(`Invalid YYYY-MM-DD date string: ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days));
  const yr = String(dt.getUTCFullYear()).padStart(4, '0');
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dy = String(dt.getUTCDate()).padStart(2, '0');
  return `${yr}-${mo}-${dy}`;
}

export function zonedMidnightUtc(dateStr: string, timeZone: string): Date {
  if (!DATE_ONLY_REGEX.test(dateStr)) {
    throw new Error(`Invalid YYYY-MM-DD date string: ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const naiveUtcMs = Date.UTC(y!, m! - 1, d!, 0, 0, 0);
  const offset1 = getTimeZoneOffsetMs(new Date(naiveUtcMs), timeZone);
  const candidate = naiveUtcMs - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(candidate), timeZone);
  return new Date(naiveUtcMs - offset2);
}

export function zonedDayBoundsUtc(
  dateStr: string,
  timeZone: string,
): { startUtc: Date; endUtc: Date } {
  const startUtc = zonedMidnightUtc(dateStr, timeZone);
  const nextDateStr = addDaysToDateString(dateStr, 1);
  const endUtc = zonedMidnightUtc(nextDateStr, timeZone);
  return { startUtc, endUtc };
}

export function enumerateLocalDates(fromDate: string, toDate: string): string[] {
  if (!DATE_ONLY_REGEX.test(fromDate) || !DATE_ONLY_REGEX.test(toDate)) {
    throw new Error('fromDate and toDate must be YYYY-MM-DD');
  }
  if (fromDate > toDate) {
    return [];
  }
  const dates: string[] = [];
  let cursor = fromDate;
  while (cursor <= toDate) {
    dates.push(cursor);
    cursor = addDaysToDateString(cursor, 1);
    if (dates.length > 400) {
      throw new Error('Date range exceeds maximum safe enumeration window');
    }
  }
  return dates;
}

export function daysBetweenInclusive(fromDate: string, toDate: string): number {
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const start = Date.UTC(fy!, fm! - 1, fd!);
  const end = Date.UTC(ty!, tm! - 1, td!);
  return Math.floor((end - start) / MS_PER_DAY) + 1;
}

export type SupportedPeriod = '7d' | '14d' | '30d' | 'this_month' | 'last_month';

export interface PeriodWindow {
  period: SupportedPeriod;
  fromDate: string;
  toDate: string;
  totalPeriodDays: number;
  elapsedDays: number;
  remainingDays: number;
}

export function resolvePeriodWindow(
  period: SupportedPeriod,
  timeZone: string,
  now: Date = new Date(),
): PeriodWindow {
  const today = formatDateInTimeZone(now, timeZone);
  const [yearStr, monthStr] = today.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);

  if (period === '7d' || period === '14d' || period === '30d') {
    const days = period === '7d' ? 7 : period === '14d' ? 14 : 30;
    const fromDate = addDaysToDateString(today, -(days - 1));
    return {
      period,
      fromDate,
      toDate: today,
      totalPeriodDays: days,
      elapsedDays: days,
      remainingDays: 0,
    };
  }

  if (period === 'this_month') {
    const firstDay = `${yearStr}-${monthStr}-01`;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const lastDay = `${yearStr}-${monthStr}-${String(daysInMonth).padStart(2, '0')}`;
    const elapsedDays = daysBetweenInclusive(firstDay, today);
    const remainingDays = Math.max(0, daysInMonth - elapsedDays);
    return {
      period,
      fromDate: firstDay,
      toDate: lastDay,
      totalPeriodDays: daysInMonth,
      elapsedDays,
      remainingDays,
    };
  }

  // last_month
  const prevMonthDate = new Date(Date.UTC(year, month - 2, 1));
  const py = String(prevMonthDate.getUTCFullYear()).padStart(4, '0');
  const pm = String(prevMonthDate.getUTCMonth() + 1).padStart(2, '0');
  const prevDays = new Date(
    Date.UTC(prevMonthDate.getUTCFullYear(), prevMonthDate.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return {
    period,
    fromDate: `${py}-${pm}-01`,
    toDate: `${py}-${pm}-${String(prevDays).padStart(2, '0')}`,
    totalPeriodDays: prevDays,
    elapsedDays: prevDays,
    remainingDays: 0,
  };
}
