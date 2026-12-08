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
  // Calendario vacío y sin calendario escolar: las pantallas que no lo prueban no lo necesitan.
  http.get('/api/v1/calendar', ({ request }) => {
    const query = new URL(request.url).searchParams;
    return HttpResponse.json({
      from: query.get('from'),
      to: query.get('to'),
      items: [],
      subjects: [],
    });
  }),
  // Ajustes del personal: sin verificación en dos pasos.
  http.get('/api/v1/auth/2fa', () => HttpResponse.json({ enabled: false, recoveryCodesLeft: 0 })),
  // Legado sin nada: ni avisos en el calendario ni ranking.
  http.get('/api/v1/legacy/summary', () => HttpResponse.json({ items: [] })),
  http.get('/api/v1/legacy/ranking', () => HttpResponse.json({ items: [] })),
  http.get('/api/v1/legacy/me', () =>
    HttpResponse.json({
      items: [],
      requests: [],
      loans: [],
      activeLoans: 0,
      maxActiveLoans: 3,
      pendingRequests: 0,
      maxPendingRequests: 3,
      overdue: false,
      remindReturns: false,
    }),
  ),
  http.get('/api/v1/school-calendar', () =>
    HttpResponse.json(
      { error: { code: 'SCHOOL_CALENDAR_NOT_FOUND', message: 'Sin calendario escolar' } },
      { status: 404 },
    ),
  ),
];
