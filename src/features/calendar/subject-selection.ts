/** Una asignatura del curso, tal como se ofrece en el filtro. */
export interface SubjectOption {
  id: string;
  name: string;
}

/** Qué asignaturas se ven: todas, las del profesor o una selección. */
export type SubjectSelection =
  { kind: 'all' } | { kind: 'mine' } | { kind: 'some'; ids: readonly string[] };

export const MINE_PARAM = 'mias';
export const ALL_PARAM = 'todas';

/**
 * Lee `?asignatura=`: ids de asignaturas del curso separados por comas (los demás se
 * ignoran), `mias` o `todas`. Sin valor, «Mis asignaturas» si `mineByDefault`.
 */
export function parseSelection(
  param: string | null,
  options: { subjects: readonly SubjectOption[]; canMine: boolean; mineByDefault: boolean },
): SubjectSelection {
  const ids = (param ?? '').split(',').filter((id) => options.subjects.some((s) => s.id === id));
  if (ids.length > 0) return { kind: 'some', ids };
  if (options.canMine && (param === MINE_PARAM || (param !== ALL_PARAM && options.mineByDefault))) {
    return { kind: 'mine' };
  }
  return { kind: 'all' };
}

/**
 * Ids marcados según la selección. Con «Todas» no hay ninguna marcada: así, marcar una
 * casilla deja solo esa, que es lo que se busca al filtrar.
 */
export function checkedIds(value: SubjectSelection, mine: readonly string[]): string[] {
  if (value.kind === 'all') return [];
  if (value.kind === 'mine') return [...mine];
  return [...value.ids];
}

/** Convierte un conjunto de ids marcados en el valor de la dirección, con sus atajos. */
export function toParam(
  ids: readonly string[],
  subjects: readonly SubjectOption[],
  mine: readonly string[],
): string {
  const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((id) => b.includes(id));
  // Sin nada marcado no se vería ninguna asignatura: se vuelve a todas.
  if (
    ids.length === 0 ||
    same(
      ids,
      subjects.map((s) => s.id),
    )
  )
    return ALL_PARAM;
  if (mine.length > 0 && same(ids, mine)) return MINE_PARAM;
  // En el orden de la lista, para que la dirección no dependa del orden de los clics.
  return subjects
    .filter((s) => ids.includes(s.id))
    .map((s) => s.id)
    .join(',');
}
