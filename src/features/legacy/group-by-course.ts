import type { FoldGroup } from '../../components/FoldableList';
import type { LegacyItem } from './api';

/** Grupo de los objetos cuya asignatura ya no se imparte en ningún curso activo. */
export const OTHER_GROUP = 'other';

/**
 * Agrupa los objetos por los cursos donde se imparte su asignatura este año. Un objeto de una
 * asignatura común (por ejemplo, IPE) sale en cada uno de sus cursos; los que no tienen
 * ninguno van al final, en «Otros».
 */
export function groupByCourse(items: readonly LegacyItem[], otherTitle: string) {
  const groups = new Map<string, FoldGroup<LegacyItem>>();
  const other: FoldGroup<LegacyItem> = { id: OTHER_GROUP, title: otherTitle, items: [] };
  for (const item of items) {
    if (item.relatedCourses.length === 0) other.items.push(item);
    for (const course of item.relatedCourses) {
      const group = groups.get(course.id) ?? { id: course.id, title: course.name, items: [] };
      group.items.push(item);
      groups.set(course.id, group);
    }
  }
  const sorted = [...groups.values()].sort((a, b) => a.title.localeCompare(b.title, 'es'));
  return other.items.length > 0 ? [...sorted, other] : sorted;
}
