import type { MyCourse } from '../../api/client';
import { useSession } from '../auth/session';

export interface ManagedCourse extends MyCourse {
  /** Imparte alguna asignatura en el curso. */
  teaches: boolean;
  /** Es su tutor: nombra delegado y subdelegado. */
  tutors: boolean;
  /**
   * Admite, renombra y retira alumnos y reenvía invitaciones: quien imparte en el curso o es
   * su tutor, aunque no tenga ninguna asignatura en él.
   */
  managesStudents: boolean;
}

/** Cursos donde la persona imparte o es tutora, según la sesión. */
export function useManagedCourses(): ManagedCourse[] {
  const session = useSession();
  if (session.data?.status !== 'authenticated') return [];
  return session.data.courses
    .map((course) => {
      const teaches = course.roles.includes('teacher');
      const tutors = course.roles.includes('tutor');
      return { ...course, teaches, tutors, managesStudents: teaches || tutors };
    })
    .filter((course) => course.managesStudents)
    .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
}
