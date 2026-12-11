import type { RouteObject } from 'react-router';

/**
 * Pantallas del panel de administración, cargadas bajo demanda (`lazy`): no pesan en la
 * descarga inicial del alumnado ni del profesorado.
 */
export const adminRoutes: RouteObject[] = [
  {
    index: true,
    lazy: async () => ({ Component: (await import('./stats/StatsPage')).StatsPage }),
  },
  {
    path: 'cursos',
    lazy: async () => ({ Component: (await import('./courses/CoursesPage')).CoursesPage }),
  },
  {
    path: 'cursos/nuevo',
    lazy: async () => ({ Component: (await import('./courses/NewCoursePage')).NewCoursePage }),
  },
  {
    path: 'cursos/:id',
    lazy: async () => ({ Component: (await import('./courses/EditCoursePage')).EditCoursePage }),
  },
  {
    path: 'profesorado',
    lazy: async () => ({ Component: (await import('./teachers/TeachersPage')).TeachersPage }),
  },
  {
    path: 'profesorado/nuevo',
    lazy: async () => ({
      Component: (await import('./teachers/NewTeacherPage')).NewTeacherPage,
    }),
  },
  {
    path: 'asignaturas',
    lazy: async () => ({ Component: (await import('./subjects/SubjectsPage')).SubjectsPage }),
  },
  {
    path: 'asignaturas/nueva',
    lazy: async () => ({
      Component: (await import('./subjects/SubjectFormPage')).SubjectFormPage,
    }),
  },
  {
    path: 'asignaturas/:id',
    lazy: async () => ({
      Component: (await import('./subjects/SubjectFormPage')).SubjectFormPage,
    }),
  },
  {
    path: 'limites',
    lazy: async () => ({ Component: (await import('./limits/LimitsPage')).LimitsPage }),
  },
  {
    path: 'calendario-escolar',
    lazy: async () => ({
      Component: (await import('./school-calendar/SchoolCalendarPage')).SchoolCalendarPage,
    }),
  },
  {
    path: 'calendario-escolar/nuevo',
    lazy: async () => ({
      Component: (await import('./school-calendar/AddNonLectiveDayPage')).AddNonLectiveDayPage,
    }),
  },
  {
    path: 'administracion',
    lazy: async () => ({ Component: (await import('./admins/AdminsPage')).AdminsPage }),
  },
  {
    path: 'administracion/nueva',
    lazy: async () => ({ Component: (await import('./admins/NewAdminPage')).NewAdminPage }),
  },
  {
    // Alumnado: tarjetas por curso con «Invitar alumnos» y «Ver alumnado».
    path: 'alumnado',
    lazy: async () => ({
      Component: (await import('./students/StudentsHubPage')).StudentsHubPage,
    }),
  },
  {
    // El alumnado de un curso, con las mismas pantallas que usa el profesorado en "Mi alumnado".
    path: 'alumnado/:courseId',
    lazy: async () => ({
      Component: (await import('../course-admin/CourseStudentsPage')).CourseStudentsPage,
    }),
  },
  {
    path: 'alumnado/:courseId/invitar',
    lazy: async () => ({
      Component: (await import('../course-admin/AdmitStudentsPage')).AdmitStudentsPage,
    }),
  },
  {
    // Direcciones antiguas, por si alguien las guardó.
    path: 'cursos/:courseId/alumnado/*',
    lazy: async () => ({
      Component: (await import('./students/OldStudentsRedirect')).OldStudentsRedirect,
    }),
  },
];
