import type { RouteObject } from 'react-router';

/**
 * Pantallas del panel de administración, cargadas bajo demanda (`lazy`): no pesan en la
 * descarga inicial del alumnado ni del profesorado.
 */
export const adminRoutes: RouteObject[] = [
  {
    index: true,
    lazy: async () => ({ Component: (await import('./AdminHomePage')).AdminHomePage }),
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
];
