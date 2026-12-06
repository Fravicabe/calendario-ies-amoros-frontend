import { useQuery } from '@tanstack/react-query';
import { api, unwrap, type Schemas } from '../../api/client';

export type Course = Schemas['Course'];
export type Teacher = Schemas['Teacher'];
export type Subject = Schemas['Subject'];
export type Settings = Schemas['Settings'];
export type Limits = Omit<Settings, 'lastChange'>;
export type Stats = Schemas['Stats'];

export const LIMIT_FIELDS = [
  'maxExamsPerWeek',
  'maxExamsPerDay',
  'maxItemsPerDay',
  'maxActiveLoans',
] as const satisfies readonly (keyof Limits)[];
export type LimitField = (typeof LIMIT_FIELDS)[number];

/** Límites que admite el backend para cada ajuste. */
export const LIMIT_RANGES: Record<LimitField, { min: number; max: number }> = {
  maxExamsPerWeek: { min: 1, max: 20 },
  maxExamsPerDay: { min: 1, max: 10 },
  maxItemsPerDay: { min: 1, max: 20 },
  maxActiveLoans: { min: 0, max: 20 },
};

export const adminKeys = {
  courses: (academicYear: string) => ['admin', 'courses', academicYear] as const,
  allCourses: ['admin', 'courses'] as const,
  teachers: ['admin', 'teachers'] as const,
  admins: ['admin', 'admins'] as const,
  subjects: (academicYear: string) => ['admin', 'subjects', academicYear] as const,
  settings: ['admin', 'settings'] as const,
  stats: (academicYear: string) => ['admin', 'stats', academicYear] as const,
};

/** Un centro tiene pocos cursos y profesores: se piden todas las páginas (hasta 1000). */
const MAX_PAGES = 10;

async function allPages<T>(
  fetchPage: (cursor: string | undefined) => Promise<{ items: T[]; nextCursor: string | null }>,
): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await fetchPage(cursor);
    items.push(...result.items);
    if (!result.nextCursor) break;
    cursor = result.nextCursor;
  }
  return items;
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, 'es', { numeric: true });

export function useCourses(academicYear: string) {
  return useQuery({
    queryKey: adminKeys.courses(academicYear),
    queryFn: async () =>
      (
        await allPages((cursor) =>
          unwrap(
            api.GET('/courses', {
              params: { query: { academicYear, limit: 100, ...(cursor ? { cursor } : {}) } },
            }),
          ),
        )
      ).sort(byName),
  });
}

export function useTeachers() {
  return useQuery({
    queryKey: adminKeys.teachers,
    queryFn: async () =>
      (
        await allPages((cursor) =>
          unwrap(
            api.GET('/teachers', {
              params: { query: { limit: 100, ...(cursor ? { cursor } : {}) } },
            }),
          ),
        )
      ).sort(byName),
  });
}

export function useAdmins() {
  return useQuery({
    queryKey: adminKeys.admins,
    queryFn: async () =>
      (
        await allPages((cursor) =>
          unwrap(
            api.GET('/admins', {
              params: { query: { limit: 100, ...(cursor ? { cursor } : {}) } },
            }),
          ),
        )
      ).sort(byName),
  });
}

/** Estadísticas del centro para la portada del panel (solo cifras agregadas). */
export function useStats(academicYear: string) {
  return useQuery({
    queryKey: adminKeys.stats(academicYear),
    queryFn: () => unwrap(api.GET('/stats', { params: { query: { academicYear } } })),
  });
}

export function useSettings() {
  return useQuery({
    queryKey: adminKeys.settings,
    queryFn: () => unwrap(api.GET('/settings')),
  });
}

/** Todos los cursos no archivados, de cualquier año (para buscar uno por su id). */
export function useAllCourses() {
  return useQuery({
    queryKey: [...adminKeys.allCourses, 'all'],
    queryFn: () =>
      allPages((cursor) =>
        unwrap(
          api.GET('/courses', { params: { query: { limit: 100, ...(cursor ? { cursor } : {}) } } }),
        ),
      ),
  });
}

export function useSubjects(academicYear: string) {
  return useQuery({
    queryKey: adminKeys.subjects(academicYear),
    queryFn: async () =>
      (
        await allPages((cursor) =>
          unwrap(
            api.GET('/subjects', {
              params: { query: { academicYear, limit: 100, ...(cursor ? { cursor } : {}) } },
            }),
          ),
        )
      ).sort(byName),
  });
}
