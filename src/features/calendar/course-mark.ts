/**
 * Marca de curso para cuando se ven varios cursos a la vez (jefatura, profesorado con varios
 * grupos): una etiqueta corta («1DAW») y un color propio del curso. El nombre completo va
 * siempre en el nombre accesible y en el detalle; la etiqueta y el color solo ayudan a la vista.
 */
export interface CourseMark {
  id: string;
  name: string;
  tag: string;
  /** Orden del curso entre los que se ven. */
  order: number;
  /** Posición en la paleta (0-11), por orden de los cursos que se ven. */
  color: number;
}

const MAX_TAG = 6;
/**
 * Orden de la paleta para los cursos: primero los colores que no se parecen al rojo del examen
 * ni entre sí (azul, verde, violeta, turquesa, rosa...); el naranja y el rojo, al final.
 */
const COURSE_PALETTE = [0, 2, 4, 5, 3, 8, 10, 9, 6, 11, 1, 7] as const;

/** «1º DAW» → «1DAW»; «1º Desarrollo de Aplicaciones Web» → «1DAW». */
export function courseTag(name: string): string {
  const compact = name.replace(/[ºª°.·]/g, '').replace(/\s+/g, '');
  if (compact.length <= MAX_TAG) return compact.toUpperCase();
  const number = /\d+/.exec(name)?.[0] ?? '';
  const initials = name
    .replace(/\d+[ºª°]?/g, ' ')
    .split(/\s+/)
    .filter((word) => /^\p{Lu}/u.test(word))
    .map((word) => (/^\p{Lu}+$/u.test(word) ? word : word.charAt(0)))
    .join('');
  const tag = (number + initials).slice(0, MAX_TAG);
  return tag.length > number.length ? tag : compact.slice(0, MAX_TAG).toUpperCase();
}

/**
 * Marcas de los cursos en el orden dado (ya vienen ordenados por nombre). Si dos cursos acaban
 * con la misma etiqueta, se alarga con su posición para que nunca se confundan.
 */
export function courseMarks(courses: readonly { id: string; name: string }[]): CourseMark[] {
  const marks = courses.map((course, index) => ({
    id: course.id,
    name: course.name,
    tag: courseTag(course.name),
    order: index,
    color: COURSE_PALETTE[index % COURSE_PALETTE.length] ?? 0,
  }));
  const seen = new Map<string, number>();
  for (const mark of marks) seen.set(mark.tag, (seen.get(mark.tag) ?? 0) + 1);
  const counter = new Map<string, number>();
  return marks.map((mark) => {
    if ((seen.get(mark.tag) ?? 0) < 2) return mark;
    const n = (counter.get(mark.tag) ?? 0) + 1;
    counter.set(mark.tag, n);
    return { ...mark, tag: `${mark.tag}·${String(n)}` };
  });
}
