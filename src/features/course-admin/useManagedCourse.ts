import { useLocation } from 'react-router';
import { useSession } from '../auth/session';
import { useCourse } from './api';
import { useManagedCourses, type ManagedCourse } from './useManagedCourses';

export interface CourseAdminPaths {
  /** Lista de cursos de la que se viene. */
  courses: string;
  /** Alumnado del curso. */
  students: string;
  /** Invitar alumnos al curso. */
  admit: string;
}

/**
 * El curso que se gestiona y las direcciones de sus pantallas. El profesorado llega desde
 * "Mi alumnado" (cursos de su sesión); la administración, desde el panel, y puede gestionar el
 * alumnado de cualquier curso (pero no nombra delegados: eso es del tutor).
 */
export function useManagedCourse(courseId: string): {
  course: ManagedCourse | undefined;
  isPending: boolean;
  paths: CourseAdminPaths;
} {
  const session = useSession();
  const { pathname } = useLocation();
  const isAdmin = session.data?.status === 'authenticated' && session.data.user.role === 'admin';
  const fromPanel = pathname.startsWith('/admin');
  const managed = useManagedCourses().find((c) => c.id === courseId);
  const adminCourse = useCourse(courseId, isAdmin);

  const paths: CourseAdminPaths = fromPanel
    ? {
        courses: '/admin/alumnado',
        students: `/admin/alumnado/${courseId}`,
        admit: `/admin/alumnado/${courseId}/invitar`,
      }
    : {
        courses: '/mi-curso',
        students: `/mi-curso/${courseId}`,
        admit: `/mi-curso/${courseId}/admitir`,
      };

  if (!isAdmin) return { course: managed, isPending: false, paths };
  const found = adminCourse.data;
  return {
    course: found
      ? {
          id: found.id,
          name: found.name,
          academicYear: found.academicYear,
          roles: [],
          delegatesCanPublish: false,
          delegateSubjects: [],
          teaches: false,
          tutors: false,
          managesStudents: true,
        }
      : undefined,
    isPending: adminCourse.isPending,
    paths,
  };
}
