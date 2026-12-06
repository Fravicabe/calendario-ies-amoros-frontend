import type { RouteObject } from 'react-router';

/** Gestión del curso por el profesorado, cargada bajo demanda. */
export const courseAdminRoutes: RouteObject[] = [
  {
    index: true,
    lazy: async () => ({ Component: (await import('./MyCoursesPage')).MyCoursesPage }),
  },
  {
    path: ':courseId',
    lazy: async () => ({
      Component: (await import('./CourseStudentsPage')).CourseStudentsPage,
    }),
  },
  {
    path: ':courseId/admitir',
    lazy: async () => ({
      Component: (await import('./AdmitStudentsPage')).AdmitStudentsPage,
    }),
  },
];
