import { AssignmentIcon, EventIcon, ExamIcon, NoteIcon } from '../../components/icons';
import type { Language } from '../../i18n';
import type { Entry, EntryType, SchoolCalendar } from './api';
import {
  addDays,
  addMonths,
  endOfMonth,
  isWeekend,
  monthWeeks,
  startOfMonth,
  startOfWeek,
} from './dates';

export const VIEWS = ['mes', 'semana', 'lista'] as const;
export type CalendarView = (typeof VIEWS)[number];

export function isView(value: string | null): value is CalendarView {
  return VIEWS.some((view) => view === value);
}

/** Icono de cada tipo: acompaña siempre al texto o al nombre accesible, nunca va solo. */
export const ENTRY_ICONS: Record<EntryType, typeof ExamIcon> = {
  exam: ExamIcon,
  assignment: AssignmentIcon,
  event: EventIcon,
  group_note: NoteIcon,
  personal_note: NoteIcon,
};

/** Rango de fechas que pide cada vista. */
export function viewRange(view: CalendarView, anchor: string): { from: string; to: string } {
  if (view === 'semana') {
    const from = startOfWeek(anchor);
    return { from, to: addDays(from, 6) };
  }
  if (view === 'mes') {
    const weeks = monthWeeks(anchor);
    return { from: weeks[0]?.[0] ?? anchor, to: weeks.at(-1)?.[6] ?? anchor };
  }
  return { from: startOfMonth(anchor), to: endOfMonth(anchor) };
}

/** Fecha a la que llevan las flechas de «anterior» y «siguiente». */
export function shiftAnchor(view: CalendarView, anchor: string, step: 1 | -1): string {
  return view === 'semana' ? addDays(startOfWeek(anchor), 7 * step) : addMonths(anchor, step);
}

/** Entradas de cada día; las de varios días salen en todos los que abarcan. */
export function entriesByDay(
  items: readonly Entry[],
  days: readonly string[],
): Map<string, Entry[]> {
  const map = new Map<string, Entry[]>(days.map((day) => [day, []]));
  for (const entry of items) {
    for (const day of days) {
      if (entry.date <= day && day <= entry.endDate) map.get(day)?.push(entry);
    }
  }
  return map;
}

export type DayInfo = { lective: true } | { lective: false; name?: string };

/**
 * ¿Hay clase ese día? Fines de semana, días no lectivos del calendario escolar y días fuera
 * del curso. Sin calendario escolar, solo cuentan los fines de semana.
 */
export function dayInfo(calendar: SchoolCalendar | null | undefined, language: Language) {
  return (day: string): DayInfo => {
    const holiday = calendar?.nonLectiveDays.find((d) => d.from <= day && day <= d.to);
    if (holiday) {
      const name =
        language === 'ca-valencia'
          ? (holiday.name.ca ?? holiday.name.es)
          : language === 'en'
            ? (holiday.name.en ?? holiday.name.es)
            : holiday.name.es;
      return { lective: false, name };
    }
    if (isWeekend(day)) return { lective: false };
    if (calendar && (day < calendar.startDate || day > calendar.endDate)) return { lective: false };
    return { lective: true };
  };
}
