import { http, HttpResponse } from 'msw';

// Manejadores por defecto: la API responde como si no hubiera sesión.
// Cada test sustituye los que necesite con server.use(...).
export const handlers = [
  http.get('/api/v1/health', () => HttpResponse.json({ status: 'ok' })),
  http.get('/api/v1/auth/me', () =>
    HttpResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Inicia sesión para continuar' } },
      { status: 401 },
    ),
  ),
];
