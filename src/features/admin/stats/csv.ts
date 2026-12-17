import type { Stats } from '../api';

type Cell = string | number;

/**
 * Celda de CSV: entre comillas si hace falta y, si empieza por = + - @ (fórmula en una
 * hoja de cálculo), con un apóstrofo delante para que se lea como texto.
 */
function cell(value: Cell): string {
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[;"\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** CSV con punto y coma, como lo abre una hoja de cálculo en español. */
export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return rows.map((row) => row.map(cell).join(';')).join('\r\n');
}

export interface CsvLabels {
  course: string;
  weekStart: string;
  exams: string;
  assignments: string;
  overLimit: string;
  yes: string;
  no: string;
  withNotice: string;
  rescheduled: string;
  subject: string;
}

/** Las tablas del resumen en un único CSV, separadas por una línea en blanco. */
export function statsToCsv(stats: Stats, l: CsvLabels): string {
  const workload = stats.workload.courses.flatMap((course) =>
    course.cells.map((c, i) => [
      course.name,
      stats.workload.weeks[i]?.start ?? '',
      c.exams,
      c.assignments,
      c.overloaded ? l.yes : l.no,
    ]),
  );
  const lead = stats.leadTime.courses.map((c) => [
    c.name,
    c.exams,
    c.withSevenDaysNotice,
    c.rescheduled,
  ]);
  const subjects = stats.subjectsByCourse.flatMap((course) =>
    course.subjects.map((s) => [course.name, s.name, s.exams, s.assignments]),
  );
  return toCsv([
    [l.course, l.weekStart, l.exams, l.assignments, l.overLimit],
    ...workload,
    [],
    [l.course, l.exams, l.withNotice, l.rescheduled],
    ...lead,
    [],
    [l.course, l.subject, l.exams, l.assignments],
    ...subjects,
  ]);
}

/** Descarga un texto como archivo (con BOM para que Excel reconozca los acentos). */
export function downloadText(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
