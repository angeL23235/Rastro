export interface ColombianHoliday {
  date: string; // YYYY-MM-DD
  name: string;
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`;
}

export function parseIsoDate(isoDate: string): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatDisplayDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return '';
  return `${padTwo(parsed.getDate())}/${padTwo(parsed.getMonth() + 1)}/${parsed.getFullYear()}`;
}

export function formatPeriodLabel(startIso: string, endIso: string): string {
  const start = formatDisplayDate(startIso);
  const end = formatDisplayDate(endIso);
  if (!start || !end) return '';
  return `Desde ${start} hasta ${end}`;
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Moves a date to the next Monday if it is not already Monday (Colombian Law 51 of 1983 - Ley Emiliani).
 */
function moveToNextMonday(year: number, monthIndex: number, day: number): Date {
  const date = new Date(year, monthIndex, day);
  const dayOfWeek = date.getDay(); // 0 = Sun, 1 = Mon, ...
  if (dayOfWeek === 1) return date;
  const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  return addDays(date, daysUntilMonday);
}

/**
 * Computes Easter Sunday for a given Gregorian year (Anonymous Gregorian algorithm).
 */
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const holidayCache = new Map<number, Map<string, string>>();

/**
 * Returns a Map<YYYY-MM-DD, holidayName> of official Colombian public holidays for the given year.
 */
export function getColombianHolidaysMap(year: number): Map<string, string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;

  const easter = getEasterSunday(year);
  const holidays: Array<[Date, string]> = [
    // Fixed holidays
    [new Date(year, 0, 1), 'Año Nuevo'],
    [new Date(year, 4, 1), 'Día del Trabajo'],
    [new Date(year, 6, 20), 'Día de la Independencia'],
    [new Date(year, 7, 7), 'Batalla de Boyacá'],
    [new Date(year, 11, 8), 'Inmaculada Concepción'],
    [new Date(year, 11, 25), 'Navidad'],
    // Easter-dependent fixed days
    [addDays(easter, -3), 'Jueves Santo'],
    [addDays(easter, -2), 'Viernes Santo'],
    // Ley Emiliani (moved to Monday)
    [moveToNextMonday(year, 0, 6), 'Día de los Reyes Magos'],
    [moveToNextMonday(year, 2, 19), 'Día de San José'],
    [moveToNextMonday(year, 5, 29), 'San Pedro y San Pablo'],
    [moveToNextMonday(year, 7, 15), 'La Asunción de la Virgen'],
    [moveToNextMonday(year, 9, 12), 'Día de la Raza'],
    [moveToNextMonday(year, 10, 1), 'Todos los Santos'],
    [moveToNextMonday(year, 10, 11), 'Independencia de Cartagena'],
    // Easter-dependent Mondays
    [addDays(easter, 43), 'Ascensión del Señor'],
    [addDays(easter, 64), 'Corpus Christi'],
    [addDays(easter, 71), 'Sagrado Corazón de Jesús'],
  ];

  const map = new Map<string, string>();
  for (const [date, name] of holidays) {
    map.set(toIsoDate(date), name);
  }
  holidayCache.set(year, map);
  return map;
}

export function getColombianHolidayName(isoDate: string): string | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;
  const holidays = getColombianHolidaysMap(parsed.getFullYear());
  return holidays.get(isoDate) ?? null;
}

export function isWeekend(isoDate: string): boolean {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return false;
  const day = parsed.getDay();
  return day === 0 || day === 6;
}

export function isBusinessDay(isoDate: string): boolean {
  return !isWeekend(isoDate) && getColombianHolidayName(isoDate) === null;
}

/** Weekend days inside a range that are not holidays (holidays are reported separately). */
export function getWeekendWorkDays(startIso: string, endIso: string): string[] {
  return getDateRangeIso(startIso, endIso).filter(
    (iso) => isWeekend(iso) && getColombianHolidayName(iso) === null
  );
}

export function getDateRangeIso(startIso: string, endIso: string): string[] {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end || start > end) return [];

  const dates: string[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  let safetyCounter = 0;
  while (cursor <= end && safetyCounter < 400) {
    dates.push(toIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    safetyCounter += 1;
  }
  return dates;
}

export function getBusinessDaysInRange(startIso: string, endIso: string): {
  businessDays: string[];
  skippedHolidays: ColombianHoliday[];
} {
  const allDates = getDateRangeIso(startIso, endIso);
  const businessDays: string[] = [];
  const skippedHolidays: ColombianHoliday[] = [];

  for (const iso of allDates) {
    const holidayName = getColombianHolidayName(iso);
    if (holidayName) {
      skippedHolidays.push({ date: iso, name: holidayName });
      continue;
    }
    if (!isWeekend(iso)) {
      businessDays.push(iso);
    }
  }

  return { businessDays, skippedHolidays };
}

/**
 * Computes the next biweekly (quincena) period given the current period end date.
 * 1-15 -> 16-endOfMonth; 16-endOfMonth -> 1-15 of next month.
 */
export function getNextQuincenaPeriod(currentEndIso: string): {
  periodStart: string;
  periodEnd: string;
} {
  const end = parseIsoDate(currentEndIso);
  if (!end) {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    return {
      periodStart: toIsoDate(new Date(y, m, 1)),
      periodEnd: toIsoDate(new Date(y, m, 15)),
    };
  }

  const nextStart = addDays(end, 1);
  const y = nextStart.getFullYear();
  const m = nextStart.getMonth();
  const d = nextStart.getDate();

  if (d <= 15) {
    return {
      periodStart: toIsoDate(nextStart),
      periodEnd: toIsoDate(new Date(y, m, 15)),
    };
  }

  const lastDayOfMonth = new Date(y, m + 1, 0);
  return {
    periodStart: toIsoDate(nextStart),
    periodEnd: toIsoDate(lastDayOfMonth),
  };
}
