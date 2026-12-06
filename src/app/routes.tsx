import { Navigate, type RouteObject } from 'react-router';
import { AdminHomePage } from '../features/admin/AdminHomePage';
import { AdminLayout } from '../features/admin/AdminLayout';
import { CoursesPage } from '../features/admin/courses/CoursesPage';
import { NewCoursePage } from '../features/admin/courses/NewCoursePage';
import { LimitsPage } from '../features/admin/limits/LimitsPage';
import { ActivatePage } from '../features/auth/ActivatePage';
import { ChangePasswordPage } from '../features/auth/ChangePasswordPage';
import { LoginPage } from '../features/auth/LoginPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { Layout } from './Layout';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { RequireAuth } from './RequireAuth';

/**
 * Rutas de la aplicación (en castellano, como las direcciones que verá el centro).
 * El rol se comprueba también, y sobre todo, en el backend.
 */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/calendario" replace /> },
      { path: 'entrar', element: <LoginPage /> },
      { path: 'activar', element: <ActivatePage /> },
      {
        path: 'calendario',
        element: (
          <RequireAuth>
            <PlaceholderPage titleKey="nav.calendar" />
          </RequireAuth>
        ),
      },
      {
        path: 'carga',
        element: (
          <RequireAuth roles={['teacher', 'admin']}>
            <PlaceholderPage titleKey="nav.workload" />
          </RequireAuth>
        ),
      },
      {
        path: 'mi-curso',
        element: (
          <RequireAuth roles={['teacher']}>
            <PlaceholderPage titleKey="nav.myCourse" />
          </RequireAuth>
        ),
      },
      {
        path: 'admin',
        element: (
          <RequireAuth roles={['admin']}>
            <AdminLayout />
          </RequireAuth>
        ),
        children: [
          { index: true, element: <AdminHomePage /> },
          { path: 'cursos', element: <CoursesPage /> },
          { path: 'cursos/nuevo', element: <NewCoursePage /> },
          { path: 'limites', element: <LimitsPage /> },
        ],
      },
      {
        path: 'preferencias',
        element: (
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        ),
      },
      {
        path: 'preferencias/contrasena',
        element: (
          <RequireAuth>
            <ChangePasswordPage />
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
