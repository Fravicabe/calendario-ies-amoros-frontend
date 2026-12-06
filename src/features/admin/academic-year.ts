/**
 * Curso académico con el formato del backend ("2026-2027"). Desde julio se considera el
 * siguiente, porque es cuando jefatura prepara los cursos nuevos.
 */
export function academicYearOf(date: Date): string {
  const year = date.getFullYear();
  const start = date.getMonth() >= 6 ? year : year - 1;
  return `${String(start)}-${String(start + 1)}`;
}

/** El curso académico de `year` desplazado `offset` años ("2026-2027", 1 → "2027-2028"). */
export function shiftAcademicYear(year: string, offset: number): string {
  const start = Number(year.slice(0, 4)) + offset;
  return `${String(start)}-${String(start + 1)}`;
}
