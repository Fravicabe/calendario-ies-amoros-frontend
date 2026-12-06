import { useQuery } from '@tanstack/react-query';
import { api, unwrap, type Schemas } from '../../api/client';

export type CourseStudent = Schemas['CourseStudent'];
export type AdmissionResult = Schemas['AdmissionResult'];

export const courseAdminKeys = {
  course: (courseId: string) => ['course-admin', courseId, 'course'] as const,
  students: (courseId: string) => ['course-admin', courseId, 'students'] as const,
  subjects: (courseId: string) => ['course-admin', courseId, 'subjects'] as const,
};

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

/** Datos del curso (tutor, delegados). El profesorado puede leer la lista de cursos. */
export function useCourse(courseId: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: courseAdminKeys.course(courseId),
    queryFn: async () => {
      const courses = await allPages((cursor) =>
        unwrap(
          api.GET('/courses', { params: { query: { limit: 100, ...(cursor ? { cursor } : {}) } } }),
        ),
      );
      return courses.find((course) => course.id === courseId) ?? null;
    },
  });
}

export function useCourseStudents(courseId: string) {
  return useQuery({
    queryKey: courseAdminKeys.students(courseId),
    queryFn: async () =>
      (
        await allPages((cursor) =>
          unwrap(
            api.GET('/courses/{id}/students', {
              params: {
                path: { id: courseId },
                query: { limit: 100, ...(cursor ? { cursor } : {}) },
              },
            }),
          ),
        )
      ).sort(byName),
  });
}

export function useCourseSubjects(courseId: string) {
  return useQuery({
    queryKey: courseAdminKeys.subjects(courseId),
    queryFn: async () =>
      (
        await allPages((cursor) =>
          unwrap(
            api.GET('/subjects', {
              params: { query: { courseId, limit: 100, ...(cursor ? { cursor } : {}) } },
            }),
          ),
        )
      ).sort(byName),
  });
}
