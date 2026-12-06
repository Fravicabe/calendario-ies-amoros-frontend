import { Navigate, Outlet, type RouteObject } from 'react-router';
import { AdminLayout } from '../features/admin/AdminLayout';
import { adminRoutes } from '../features/admin/routes';
import { courseAdminRoutes } from '../features/course-admin/routes';
import { ActivatePage } from '../features/auth/ActivatePage';
import { CalendarPage } from '../features/calendar/CalendarPage';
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
        // Solo se usa una vez, para crear la primera cuenta de administración.
        path: 'configurar',
        lazy: async () => ({ Component: (await import('../features/setup/SetupPage')).SetupPage }),
      },
      {
        path: 'calendario',
        element: (
          <RequireAuth>
            <CalendarPage />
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
            <Outlet />
          </RequireAuth>
        ),
        children: courseAdminRoutes,
      },
      {
        path: 'admin',
        element: (
          <RequireAuth roles={['admin']}>
            <AdminLayout />
          </RequireAuth>
        ),
        // El panel se descarga solo al entrar en él: el alumnado nunca lo necesita.
        children: adminRoutes,
      },
      // Direcciones antiguas: se mantienen por si alguien las guardó.
      { path: 'preferencias', element: <Navigate to="/ajustes" replace /> },
      { path: 'preferencias/contrasena', element: <Navigate to="/ajustes/contrasena" replace /> },
      {
        path: 'ajustes',
        element: (
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        ),
      },
      {
        path: 'ajustes/contrasena',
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
