import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { fakeStudent } from '../mocks/data';
import { server } from '../mocks/server';

// Comprueba que la API simulada funciona antes de que la usen los tests de cada pantalla.
describe('API simulada (MSW)', () => {
  it('responde 401 en /auth/me sin sesión', async () => {
    const res = await fetch(new URL('/api/v1/auth/me', location.origin));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      error: { code: 'UNAUTHENTICATED', message: 'Inicia sesión para continuar' },
    });
  });

  it('permite sustituir un manejador en un test', async () => {
    server.use(http.get('/api/v1/auth/me', () => HttpResponse.json({ user: fakeStudent })));
    const res = await fetch(new URL('/api/v1/auth/me', location.origin));
    expect(await res.json()).toEqual({ user: fakeStudent });
  });
});
