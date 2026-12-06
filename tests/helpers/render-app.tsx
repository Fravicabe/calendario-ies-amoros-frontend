import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { MyCourse, User } from '../../src/api/client';
import { routes } from '../../src/app/routes';
import { fakeCsrfToken } from '../mocks/data';
import { server } from '../mocks/server';

/** Monta la aplicación completa en una ruta, con la API simulada por MSW. */
export function renderApp(path: string) {
  // Sin reintentos: en los tests un fallo debe verse al momento.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient };
}

/** Hace que GET /auth/me devuelva esta persona con sesión iniciada. */
export function signInAs(user: User, courses: MyCourse[] = []): void {
  server.use(
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json({ user, csrfToken: fakeCsrfToken, courses }),
    ),
  );
}
