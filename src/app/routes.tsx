import { Navigate, type RouteObject } from 'react-router';
import { LoginPage } from '../features/auth/LoginPage';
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
            <PlaceholderPage titleKey="nav.admin" />
          </RequireAuth>
        ),
      },
      {
        path: 'preferencias',
        element: (
          <RequireAuth>
            <PlaceholderPage titleKey="nav.settings" />
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
