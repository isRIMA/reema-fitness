const MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(Number(value))) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(Number(value));
}

export function formatMaybe(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const n = Number(value);
  const d = Number.isInteger(n) ? 0 : digits;
  return formatNumber(n, d);
}

export function parseISODate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(value: string, days: number): string {
  const date = parseISODate(value);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function formatArabicDate(value: string | Date, withWeekday = true): string {
  const date = typeof value === "string" ? parseISODate(value) : value;
  const day = date.getDate();
  const month = MONTHS[date.getMonth()];
  const year = date.getFullYear();
  if (!withWeekday) return `${day} ${month} ${year}`;
  return `${WEEKDAYS[date.getDay()]}، ${day} ${month} ${year}`;
}

export function formatShortDate(value: string): string {
  const date = parseISODate(value);
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function monthLabel(year: number, monthIndex: number): string {
  return `${MONTHS[monthIndex]} ${year}`;
}

export function startOfWeek(value: string, weekStartDay: number): string {
  const date = parseISODate(value);
  const diff = (date.getDay() - weekStartDay + 7) % 7;
  date.setDate(date.getDate() - diff);
  return toISODate(date);
}

export function endOfWeek(value: string, weekStartDay: number): string {
  return addDaysISO(startOfWeek(value, weekStartDay), 6);
}

export function startOfMonth(value: string): string {
  const date = parseISODate(value);
  return toISODate(new Date(date.getFullYear(), date.getMonth(), 1));
}

export function endOfMonth(value: string): string {
  const date = parseISODate(value);
  return toISODate(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

export function eachDate(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to) {
    dates.push(cursor);
    cursor = addDaysISO(cursor, 1);
  }
  return dates;
}

export function weekdayOf(value: string): number {
  return parseISODate(value).getDay();
}
