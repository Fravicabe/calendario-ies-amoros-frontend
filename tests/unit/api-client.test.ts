import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  api,
  ApiError,
  CSRF_HEADER,
  getCsrfToken,
  onSessionEnded,
  setCsrfToken,
  toApiError,
  unwrap,
} from '../../src/api/client';
import { fakeCourse, fakeCsrfToken, fakeStudent } from '../mocks/data';
import { server } from '../mocks/server';

const me = { user: fakeStudent, csrfToken: fakeCsrfToken, courses: [fakeCourse] };

afterEach(() => {
  setCsrfToken(null);
});

describe('cliente de la API', () => {
  it('guarda en memoria el token CSRF que devuelve /auth/me', async () => {
    server.use(http.get('/api/v1/auth/me', () => HttpResponse.json(me)));

    const data = await unwrap(api.GET('/auth/me'));

    expect(data.user.name).toBe('Alumna de Prueba');
    expect(getCsrfToken()).toBe(fakeCsrfToken);
  });

  it('envía el token CSRF en las peticiones que modifican datos y no en las de lectura', async () => {
    const seen: Record<string, string | null> = {};
    server.use(
      http.get('/api/v1/calendar', ({ request }) => {
        seen.GET = request.headers.get(CSRF_HEADER);
        return HttpResponse.json({ entries: [], nonLectiveDays: [] });
      }),
      http.post('/api/v1/auth/logout', ({ request }) => {
        seen.POST = request.headers.get(CSRF_HEADER);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    setCsrfToken(fakeCsrfToken);

    await api.GET('/calendar', { params: { query: { from: '2027-01-01', to: '2027-01-31' } } });
    await unwrap(api.POST('/auth/logout'));

    expect(seen).toEqual({ GET: null, POST: fakeCsrfToken });
    expect(getCsrfToken()).toBeNull();
  });

  it('toma el token nuevo tras iniciar sesión y tras cambiar la contraseña', async () => {
    server.use(
      http.post('/api/v1/auth/login', () =>
        HttpResponse.json({ user: fakeStudent, csrfToken: 'token-login' }),
      ),
      http.post('/api/v1/auth/password', () => HttpResponse.json({ csrfToken: 'token-nuevo' })),
    );

    await unwrap(api.POST('/auth/login', { body: { email: fakeStudent.email, password: 'x' } }));
    expect(getCsrfToken()).toBe('token-login');

    await unwrap(
      api.POST('/auth/password', {
        body: { currentPassword: 'x', newPassword: 'una-contraseña-larga' },
      }),
    );
    expect(getCsrfToken()).toBe('token-nuevo');
  });

  it('avisa de que la sesión ha terminado cuando una petición con sesión recibe 401', async () => {
    const listener = vi.fn();
    const unsubscribe = onSessionEnded(listener);
    setCsrfToken(fakeCsrfToken);

    await api.GET('/auth/me');

    expect(listener).toHaveBeenCalledOnce();
    expect(getCsrfToken()).toBeNull();
    unsubscribe();
  });

  it('no avisa de nada con un 401 sin sesión, como una contraseña incorrecta', async () => {
    const listener = vi.fn();
    const unsubscribe = onSessionEnded(listener);
    server.use(
      http.post('/api/v1/auth/login', () =>
        HttpResponse.json(
          { error: { code: 'INVALID_CREDENTIALS', message: 'Correo o contraseña incorrectos' } },
          { status: 401 },
        ),
      ),
    );

    const call = unwrap(
      api.POST('/auth/login', { body: { email: fakeStudent.email, password: 'mal' } }),
    );

    await expect(call).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('convierte los errores del backend en ApiError con su código y detalles', async () => {
    const details = { warnings: [{ code: 'NON_LECTIVE_DAY' }] };
    server.use(
      http.post('/api/v1/entries', () =>
        HttpResponse.json(
          { error: { code: 'NON_LECTIVE_DAY', message: 'Día no lectivo', details } },
          { status: 409 },
        ),
      ),
    );

    const error: unknown = await unwrap(
      api.POST('/entries', {
        body: {
          courseId: fakeCourse.id,
          type: 'exam',
          title: 'Examen de prueba',
          date: '2026-12-08',
        },
      }),
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'NON_LECTIVE_DAY', details });
  });

  it('convierte un fallo de red en NETWORK_ERROR', async () => {
    server.use(http.get('/api/v1/auth/me', () => HttpResponse.error()));

    await expect(unwrap(api.GET('/auth/me'))).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });

  it('da un código genérico a errores sin el formato del backend', () => {
    expect(toApiError(502, '<html>Bad gateway</html>')).toMatchObject({ code: 'SERVER_ERROR' });
    expect(toApiError(418, null)).toMatchObject({ code: 'UNKNOWN_ERROR' });
  });
});
