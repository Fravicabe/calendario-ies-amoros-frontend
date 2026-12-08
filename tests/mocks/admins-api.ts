import { http, HttpResponse } from 'msw';
import type { Schemas } from '../../src/api/client';
import { fakeAdmin } from './data';
import { server } from './server';

// Datos inventados.
type Admin = Schemas['Admin'];

const error = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: code } }, { status });

/**
 * Cuentas de administración simuladas, con la regla del backend: nunca se puede retirar
 * la última cuenta activa. Empieza con la persona que tiene la sesión (`fakeAdmin`).
 */
export function mockAdminsApi(extra: Admin[] = []) {
  let admins: Admin[] = [
    {
      id: fakeAdmin.id,
      name: fakeAdmin.name,
      email: fakeAdmin.email,
      status: 'active',
      locale: 'es',
      headOfStudies: false,
      legacyManager: false,
    },
    ...extra,
  ];
  const requests: { method: string; path: string; body: unknown }[] = [];
  const record = async (request: Request) => {
    const body: unknown = await request
      .clone()
      .json()
      .catch(() => null);
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname.replace('/api/v1', ''),
      body,
    });
    return body;
  };

  server.use(
    http.get('/api/v1/admins', () => HttpResponse.json({ items: admins, nextCursor: null })),
    http.post('/api/v1/admins', async ({ request }) => {
      const body = (await record(request)) as Schemas['CreateAdminRequest'];
      if (admins.some((a) => a.email === body.email)) return error(409, 'EMAIL_IN_USE');
      const admin: Admin = {
        id: '665f0000000000000000e001',
        name: body.name,
        email: body.email,
        status: 'invited',
        locale: body.locale,
        headOfStudies: false,
        legacyManager: false,
      };
      admins = [...admins, admin];
      return HttpResponse.json(
        { admin, invitation: { sent: true, expiresAt: '2026-12-13T10:00:00.000Z' } },
        { status: 201 },
      );
    }),
    http.delete('/api/v1/admins/:id', async ({ request, params }) => {
      await record(request);
      const target = admins.find((a) => a.id === params.id);
      if (!target) return error(404, 'NOT_FOUND');
      const othersActive = admins.filter((a) => a.id !== target.id && a.status === 'active');
      if (target.status === 'active' && othersActive.length === 0) return error(409, 'LAST_ADMIN');
      admins = admins.filter((a) => a.id !== target.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );

  return { requests };
}
