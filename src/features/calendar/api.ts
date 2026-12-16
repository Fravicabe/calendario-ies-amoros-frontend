import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, unwrap, type Schemas } from '../../api/client';

export type Entry = Schemas['Entry'];
export type EntryType = Entry['type'];
export type CalendarData = Schemas['Calendar'];
export type EntryChange = Schemas['EntryChange'];
export type CreateEntry = Schemas['CreateEntryRequest'];
export type UpdateEntry = Schemas['UpdateEntryRequest'];
export type SchoolCalendar = Schemas['SchoolCalendar'];
export type EntrySearch = Schemas['EntrySearch'];

export const ENTRY_TYPES = [
  'exam',
  'assignment',
  'event',
  'group_note',
  'personal_note',
] as const satisfies readonly EntryType[];

export function isEntryType(value: string | null): value is EntryType {
  return ENTRY_TYPES.some((type) => type === value);
}

export interface CalendarFilters {
  from: string;
  to: string;
  courseId?: string | undefined;
  subjectId?: string | undefined;
  type?: EntryType | undefined;
}

export const calendarKeys = {
  all: ['calendar'] as const,
  range: (filters: CalendarFilters) => ['calendar', 'range', filters] as const,
  history: (id: string) => ['calendar', 'history', id] as const,
  schoolCalendar: (year: string) => ['calendar', 'school-calendar', year] as const,
  search: (q: string, courseId: string | undefined) =>
    ['calendar', 'search', q, courseId ?? null] as const,
};

/** Texto mínimo para buscar: con una letra saldría casi todo. */
export const MIN_SEARCH_LENGTH = 2;
/** El servidor devuelve como mucho estos resultados. */
export const MAX_SEARCH_RESULTS = 50;

/**
 * Búsqueda por título en el curso académico actual, entre lo que el usuario ya ve. Va bajo
 * `calendar`, así que se refresca al crear, editar o borrar entradas.
 */
export function useEntrySearch(q: string, courseId: string | undefined) {
  const text = q.trim();
  return useQuery({
    queryKey: calendarKeys.search(text, courseId),
    queryFn: () =>
      unwrap(
        api.GET('/calendar/search', {
          params: { query: { q: text, ...(courseId ? { courseId } : {}) } },
        }),
      ),
    enabled: text.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
  });
}

export function useCalendar(filters: CalendarFilters) {
  return useQuery({
    queryKey: calendarKeys.range(filters),
    queryFn: () =>
      unwrap(
        api.GET('/calendar', {
          params: {
            query: {
              from: filters.from,
              to: filters.to,
              ...(filters.courseId ? { courseId: filters.courseId } : {}),
              ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
              ...(filters.type ? { type: filters.type } : {}),
            },
          },
        }),
      ),
    // Al cambiar de mes se sigue viendo el anterior hasta que llega el nuevo.
    placeholderData: keepPreviousData,
  });
}

/** Calendario escolar (festivos y vacaciones); `null` si aún no hay para ese curso. */
export function useSchoolCalendar(academicYear: string) {
  return useQuery({
    queryKey: calendarKeys.schoolCalendar(academicYear),
    queryFn: async () => {
      try {
        return await unwrap(api.GET('/school-calendar', { params: { query: { academicYear } } }));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    staleTime: 10 * 60_000,
  });
}

export function useEntryHistory(id: string, enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: calendarKeys.history(id),
    queryFn: () =>
      unwrap(api.GET('/entries/{id}/history', { params: { path: { id }, query: { limit: 50 } } })),
  });
}

/** Asignaturas que imparte el profesor en un curso (para crear exámenes y entregas). */
/**
 * Asignaturas de un curso. Con `teacherId`, solo las que imparte ese profesor; con `null`,
 * todas (jefatura de estudios, o el filtro por asignatura).
 */
export function useMySubjects(courseId: string, teacherId: string | null) {
  return useQuery({
    enabled: courseId !== '',
    queryKey: ['calendar', 'subjects', courseId] as const,
    queryFn: async () => {
      const page = await unwrap(
        api.GET('/subjects', { params: { query: { courseId, limit: 100 } } }),
      );
      return page.items;
    },
    select: (subjects) =>
      subjects
        .filter((subject) => teacherId === null || subject.teacherIds.includes(teacherId))
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })),
  });
}

/**
 * Ids de las asignaturas que imparte un profesor en un curso académico, en todos sus cursos.
 * Sirve para el filtro «Mis asignaturas» del calendario.
 */
export function useTeacherSubjectIds(teacherId: string, academicYear: string, enabled: boolean) {
  return useQuery({
    enabled: enabled && teacherId !== '',
    queryKey: ['calendar', 'teacher-subjects', teacherId, academicYear] as const,
    queryFn: async () => {
      const page = await unwrap(
        api.GET('/subjects', { params: { query: { teacherId, academicYear, limit: 100 } } }),
      );
      return page.items.map((subject) => subject.id);
    },
    staleTime: 5 * 60_000,
  });
}

/** Todos los cursos no archivados de un año, para la jefatura de estudios (P9). */
export function useAllCourses(academicYear: string, enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: ['calendar', 'courses', academicYear] as const,
    queryFn: async () => {
      const page = await unwrap(
        api.GET('/courses', { params: { query: { academicYear, limit: 100 } } }),
      );
      return page.items
        .map((course) => ({ id: course.id, name: course.name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
    },
  });
}

function useInvalidateCalendar() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
      // La carga del curso y el resumen de administración dependen de las entradas.
      queryClient.invalidateQueries({ queryKey: ['workload'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] }),
    ]);
}

export function useCreateEntry() {
  const invalidate = useInvalidateCalendar();
  return useMutation({
    mutationFn: (body: CreateEntry) => unwrap(api.POST('/entries', { body })),
    onSuccess: invalidate,
  });
}

export function useUpdateEntry() {
  const invalidate = useInvalidateCalendar();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateEntry }) =>
      unwrap(api.PATCH('/entries/{id}', { params: { path: { id } }, body })),
    onSuccess: invalidate,
  });
}

/**
 * «Hecha» es una marca privada de cada persona sobre una entrega: no cambia la entrada, así
 * que solo se refresca el calendario (no la carga ni las estadísticas).
 */
export function useSetDone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      unwrap(
        done
          ? api.PUT('/entries/{id}/done', { params: { path: { id } } })
          : api.DELETE('/entries/{id}/done', { params: { path: { id } } }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  });
}

export function useDeleteEntry() {
  const invalidate = useInvalidateCalendar();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/entries/{id}', { params: { path: { id } } })),
    onSuccess: invalidate,
  });
}

/** Avisos del backend que se pueden saltar confirmando (409). */
export type SaveWarning =
  | {
      code: 'NON_LECTIVE_DAY';
      date: string;
      reason: 'weekend' | 'holiday' | 'no_classes';
      name?: string;
    }
  | {
      code: 'WORKLOAD_LIMIT_EXCEEDED';
      overloads: {
        limit: 'maxExamsPerWeek' | 'maxExamsPerDay' | 'maxItemsPerDay';
        max: number;
        count: number;
        period: string;
      }[];
    };

export function saveWarning(error: unknown): SaveWarning | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const details = error.details as Record<string, unknown> | undefined;
  if (error.code === 'NON_LECTIVE_DAY' && details && typeof details.date === 'string') {
    return {
      code: 'NON_LECTIVE_DAY',
      ...(details as Omit<Extract<SaveWarning, { code: 'NON_LECTIVE_DAY' }>, 'code'>),
    };
  }
  if (error.code === 'WORKLOAD_LIMIT_EXCEEDED' && details && Array.isArray(details.overloads)) {
    return {
      code: 'WORKLOAD_LIMIT_EXCEEDED',
      overloads: details.overloads as Extract<
        SaveWarning,
        { code: 'WORKLOAD_LIMIT_EXCEEDED' }
      >['overloads'],
    };
  }
  return null;
}
