export const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export const MONTH_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export function toYearMonth(year: number, month: number): number {
  return year * 100 + month;
}

export function fromYearMonth(yearMonth: number): { year: number; month: number } {
  const year = Math.floor(yearMonth / 100);
  const month = yearMonth % 100;
  return { year, month };
}

export function addMonths(yearMonth: number, delta: number): number {
  const { year, month } = fromYearMonth(yearMonth);
  const total = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(total / 12);
  const newMonth = ((total % 12) + 12) % 12 + 1;
  return toYearMonth(newYear, newMonth);
}

export function diffMonths(startYM: number, endYM: number): number {
  const s = fromYearMonth(startYM);
  const e = fromYearMonth(endYM);
  return (e.year - s.year) * 12 + (e.month - s.month);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function clampDayOfMonth(year: number, month: number, day: number): number {
  const maxDay = daysInMonth(year, month);
  return Math.max(1, Math.min(day, maxDay));
}

export function buildIsoDate(year: number, month: number, day: number): string {
  const safeDay = clampDayOfMonth(year, month, day);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

export function parseDateParts(input: Date | string): { year: number; month: number; day: number } {
  if (typeof input === "string") {
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(input.trim());
    if (isoMatch) {
      return {
        year: Number(isoMatch[1]),
        month: Number(isoMatch[2]),
        day: Number(isoMatch[3]),
      };
    }
    const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input.trim());
    if (brMatch) {
      return {
        year: Number(brMatch[3]),
        month: Number(brMatch[2]),
        day: Number(brMatch[1]),
      };
    }
    const parsed = new Date(input);
    return {
      year: parsed.getUTCFullYear(),
      month: parsed.getUTCMonth() + 1,
      day: parsed.getUTCDate(),
    };
  }
  return {
    year: input.getUTCFullYear(),
    month: input.getUTCMonth() + 1,
    day: input.getUTCDate(),
  };
}

export function toUTCDate(input: Date | string): Date {
  const { year, month, day } = parseDateParts(input);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

export function toIsoDateString(input: Date | string): string {
  const { year, month, day } = parseDateParts(input);
  return buildIsoDate(year, month, day);
}

export function formatDateBR(input: Date | string): string {
  const { year, month, day } = parseDateParts(input);
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}

export function formatYearMonthLong(yearMonth: number): string {
  const { year, month } = fromYearMonth(yearMonth);
  return `${MONTH_NAMES_PT[month - 1]} de ${year}`;
}

export function formatYearMonthShort(yearMonth: number): string {
  const { year, month } = fromYearMonth(yearMonth);
  return `${MONTH_SHORT_PT[month - 1]}/${String(year).slice(-2)}`;
}

export function formatYearMonthSlash(yearMonth: number): string {
  const { year, month } = fromYearMonth(yearMonth);
  return `${String(month).padStart(2, "0")}/${year}`;
}

export function currentYearMonth(now: Date = new Date()): number {
  return toYearMonth(now.getFullYear(), now.getMonth() + 1);
}

export function parseYearMonthParam(raw: string | null | undefined, fallback?: number): number {
  if (!raw) return fallback ?? currentYearMonth();
  const clean = raw.replace(/[^0-9]/g, "");
  if (clean.length === 6) {
    const ym = Number(clean);
    const { year, month } = fromYearMonth(ym);
    if (year >= 1970 && year <= 2100 && month >= 1 && month <= 12) {
      return ym;
    }
  }
  return fallback ?? currentYearMonth();
}
