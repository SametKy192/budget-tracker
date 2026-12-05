const pad = (n: number): string => String(n).padStart(2, '0');

export const toDateStr = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = (): string => toDateStr(new Date());
export const monthOf = (date: string): string => date.slice(0, 7);
export const currentMonth = (): string => monthOf(todayStr());

export function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function lastNMonths(endMonth: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftMonth(endMonth, i - (n - 1)));
}

const tr = 'tr-TR';
export const monthLabel = (month: string): string =>
  new Intl.DateTimeFormat(tr, { month: 'long', year: 'numeric' }).format(parseDate(`${month}-01`));
export const monthShort = (month: string): string =>
  new Intl.DateTimeFormat(tr, { month: 'short' }).format(parseDate(`${month}-01`)).replace('.', '');
/** "5 Aralık 2026 Cumartesi" */
export const longDate = (date: string): string =>
  new Intl.DateTimeFormat(tr, { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }).format(parseDate(date));
/** "5 Ara 2026" */
export const shortDate = (date: string): string =>
  new Intl.DateTimeFormat(tr, { day: 'numeric', month: 'short', year: 'numeric' }).format(parseDate(date));
/** "8 Aralık Salı" */
export const dayMonthWeekday = (date: string): string =>
  new Intl.DateTimeFormat(tr, { day: 'numeric', month: 'long', weekday: 'long' }).format(parseDate(date));

export function addDays(date: string, days: number): string {
  const d = parseDate(date);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

/** "Bugün", "Dün" or the long date — computed in the local time zone. */
export function relativeDay(date: string, today = todayStr()): string {
  if (date === today) return 'Bugün';
  if (date === addDays(today, -1)) return 'Dün';
  return longDate(date);
}

export function monthsBetween(from: string, to: string): number {
  const a = parseDate(from);
  const b = parseDate(to);
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}
