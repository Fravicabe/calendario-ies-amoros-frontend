import type { Workload, WorkloadWeek } from './api';

/** Peso de una semana para ordenarlas: un examen cuenta como dos entregas. */
export const weight = (week: WorkloadWeek) => week.exams * 2 + week.assignments;

/** Semanas destacadas: las que pasan del límite o tienen días cargados, y las tres con más peso. */
export function busyWeeks(data: Workload): Set<string> {
  const loadedDays = new Set(data.days.filter((d) => d.loaded).map((d) => d.date));
  const busy = new Set(
    data.weeks
      .filter(
        (w) => w.overloaded || [...loadedDays].some((date) => date >= w.start && date <= w.end),
      )
      .map((w) => w.week),
  );
  const ranked = data.weeks
    .filter((w) => weight(w) > 0)
    .sort((a, b) => weight(b) - weight(a))
    .slice(0, 3);
  for (const w of ranked) busy.add(w.week);
  return busy;
}
