// Fechas del calendario como texto "AAAA-MM-DD" (igual que la API): sin horas ni zonas
// horarias, así un examen nunca se mueve de día por el horario de verano.

/** Fecha de hoy en el navegador, como "AAAA-MM-DD". */
export function todayIso(now: Date = new Date()): string {
  return toIso(now);
}

export function toIso(date: Date): string {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "AAAA-MM-DD" a Date a mediodía local (a salvo de cambios de hora). */
export function fromIso(value: string): Date {
  const [y = 0, m = 1, d = 1] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string | null | undefined): value is string {
  return typeof value === 'string' && ISO_DATE.test(value) && toIso(fromIso(value)) === value;
}

export function addDays(value: string, days: number): string {
  const date = fromIso(value);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

/** Días entre dos fechas (positivo si `to` es posterior a `from`). */
export function diffDays(from: string, to: string): number {
  return Math.round((fromIso(to).getTime() - fromIso(from).getTime()) / 86_400_000);
}

export function addMonths(value: string, months: number): string {
  const date = fromIso(value);
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  return toIso(date);
}

/** Lunes de la semana de esa fecha (la semana empieza en lunes, como en el centro). */
export function startOfWeek(value: string): string {
  const day = fromIso(value).getDay();
  return addDays(value, -((day + 6) % 7));
}

export function startOfMonth(value: string): string {
  return `${value.slice(0, 7)}-01`;
}

export function endOfMonth(value: string): string {
  return addDays(addMonths(startOfMonth(value), 1), -1);
}

/** Días entre `from` y `to`, ambos incluidos. */
export function daysInRange(from: string, to: string): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

/** Semanas (de lunes a domingo) que cubren el mes de esa fecha. */
export function monthWeeks(value: string): string[][] {
  const first = startOfWeek(startOfMonth(value));
  const last = addDays(startOfWeek(endOfMonth(value)), 6);
  const days = daysInRange(first, last);
  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}

export function isWeekend(value: string): boolean {
  const day = fromIso(value).getDay();
  return day === 0 || day === 6;
}

/** Curso académico de una fecha: de septiembre a agosto ("2026-2027"). */
/** Días como mucho que dura una entrada (igual que el backend). */
export const MAX_ENTRY_DAYS = 92;

/**
 * Fechas que admite una nota personal (igual que el backend): del 1 de septiembre del curso
 * anterior al 31 de agosto del siguiente.
 */
export function nearbyYearsBounds(today: string): { first: string; last: string } {
  const start = Number(academicYearOfIso(today).slice(0, 4));
  return { first: `${String(start - 1)}-09-01`, last: `${String(start + 2)}-08-31` };
}

export function academicYearOfIso(value: string): string {
  const year = Number(value.slice(0, 4));
  const start = Number(value.slice(5, 7)) >= 9 ? year : year - 1;
  return `${String(start)}-${String(start + 1)}`;
}
