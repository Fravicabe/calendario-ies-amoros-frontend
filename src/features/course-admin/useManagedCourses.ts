import type { MyCourse } from '../../api/client';
import { useSession } from '../auth/session';

export interface ManagedCourse extends MyCourse {
  /** Imparte en el curso: puede admitir y retirar alumnos. */
  teaches: boolean;
  /** Es su tutor: nombra delegado y subdelegado. */
  tutors: boolean;
}

/** Cursos donde la persona imparte o es tutora, según la sesión. */
export function useManagedCourses(): ManagedCourse[] {
  const session = useSession();
  if (session.data?.status !== 'authenticated') return [];
  return session.data.courses
    .map((course) => ({
      ...course,
      teaches: course.roles.includes('teacher'),
      tutors: course.roles.includes('tutor'),
    }))
    .filter((course) => course.teaches || course.tutors)
    .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
}
