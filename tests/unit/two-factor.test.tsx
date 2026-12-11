import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockAdminsApi } from '../mocks/admins-api';
import { fakeAdmin, fakeCsrfToken, fakeStudent, fakeTeacher } from '../mocks/data';
import { server } from '../mocks/server';

// Verificación en dos pasos (TOTP). Clave, códigos y contraseñas inventados.
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const URI = `otpauth://totp/Calendario%20IES%20Amor%C3%B3s:profe?secret=${SECRET}`;
const RECOVERY = ['0a1b2-c3d4e', 'f5a6b-7c8d9'];

const apiError = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: code } }, { status });

// La interfaz está oculta por ahora (feature-flags.ts); aquí se prueba como si estuviera visible.
vi.mock('../../src/features/settings/feature-flags', () => ({ TWO_FACTOR_UI: true }));

describe('acceso con verificación en dos pasos', () => {
  it('pide el código tras la contraseña y lo envía en el segundo intento', async () => {
    const user = userEvent.setup();
    const bodies: unknown[] = [];
    server.use(
      http.post('/api/v1/auth/login', async ({ request }) => {
        const body = (await request.json()) as { code?: string };
        bodies.push(body);
        if (!body.code) return apiError(401, 'TWO_FACTOR_REQUIRED');
        if (body.code !== '123456') return apiError(401, 'INVALID_CODE');
        signInAs(fakeTeacher);
        return HttpResponse.json({ user: fakeTeacher, csrfToken: fakeCsrfToken });
      }),
    );
    const { container, router } = renderApp('/entrar');
    await screen.findByRole('heading', { name: 'Iniciar sesión' });
    expect(screen.queryByLabelText(/Código de verificación/)).toBeNull();

    await user.type(screen.getByLabelText(/Correo del centro/), fakeTeacher.email);
    await user.type(screen.getByLabelText(/^Contraseña/), 'secreto');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText(/Tu cuenta tiene verificación en dos pasos/)).toBeVisible();
    const code = screen.getByLabelText(/Código de verificación/);
    await expectNoA11yViolations(container);

    await user.type(code, '000000');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText(/El código no es correcto o ya se ha usado/)).toBeVisible();

    await user.clear(code);
    await user.type(code, ' 123456 ');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByRole('heading', { level: 1, name: 'Calendario' });
    expect(router.state.location.pathname).toBe('/calendario');
    expect(bodies).toEqual([
      { email: fakeTeacher.email, password: 'secreto' },
      { email: fakeTeacher.email, password: 'secreto', code: '000000' },
      { email: fakeTeacher.email, password: 'secreto', code: '123456' },
    ]);
  });
});

function mockTwoFactor(enabled: boolean) {
  const calls: { path: string; body: unknown }[] = [];
  let state = { enabled, recoveryCodesLeft: enabled ? 8 : 0 };
  const record = async (path: string, request: Request) => {
    const body = (await request.json()) as Record<string, string>;
    calls.push({ path, body });
    return body;
  };
  server.use(
    http.get('/api/v1/auth/2fa', () => HttpResponse.json(state)),
    http.post('/api/v1/auth/2fa/setup', async ({ request }) => {
      const body = await record('setup', request);
      if (body.password !== 'secreto') return apiError(400, 'WRONG_CURRENT_PASSWORD');
      return HttpResponse.json({ secret: SECRET, otpauthUri: URI });
    }),
    http.post('/api/v1/auth/2fa/enable', async ({ request }) => {
      const body = await record('enable', request);
      if (body.code !== '123456') return apiError(400, 'INVALID_CODE');
      state = { enabled: true, recoveryCodesLeft: RECOVERY.length };
      return HttpResponse.json({ recoveryCodes: RECOVERY });
    }),
    http.post('/api/v1/auth/2fa/disable', async ({ request }) => {
      await record('disable', request);
      state = { enabled: false, recoveryCodesLeft: 0 };
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return calls;
}

describe('verificación en dos pasos en Ajustes', () => {
  it('se activa con la contraseña y un código, y enseña los códigos de recuperación', async () => {
    const user = userEvent.setup();
    const calls = mockTwoFactor(false);
    signInAs(fakeTeacher);
    const { container } = renderApp('/ajustes');

    const section = await screen.findByRole('region', { name: 'Verificación en dos pasos' });
    expect(await within(section).findByText('Desactivada.')).toBeVisible();
    await user.click(
      within(section).getByRole('button', { name: 'Activar la verificación en dos pasos' }),
    );

    await user.type(within(section).getByLabelText(/^Contraseña actual/), 'mala');
    await user.click(within(section).getByRole('button', { name: 'Continuar' }));
    expect(await within(section).findByText(/contraseña actual no es correcta/i)).toBeVisible();
    await user.clear(within(section).getByLabelText(/^Contraseña actual/));
    await user.type(within(section).getByLabelText(/^Contraseña actual/), 'secreto');
    await user.click(within(section).getByRole('button', { name: 'Continuar' }));

    const link = await within(section).findByRole('link', { name: 'Abrir en la aplicación' });
    expect(link).toHaveAttribute('href', URI);
    expect(within(section).getByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeVisible();
    await expectNoA11yViolations(container);

    const code = within(section).getByLabelText(/^Código de 6 dígitos/);
    expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    await user.type(code, '123456');
    await user.click(within(section).getByRole('button', { name: 'Activar' }));

    const list = await within(section).findByRole('list', { name: 'Códigos de recuperación' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(RECOVERY);
    await expectNoA11yViolations(container);

    await user.click(within(section).getByRole('button', { name: 'Copiar los códigos' }));
    expect(await within(section).findByText('Códigos copiados.')).toBeVisible();
    expect(await navigator.clipboard.readText()).toBe(RECOVERY.join('\n'));

    await user.click(within(section).getByRole('button', { name: 'Ya los he guardado' }));
    expect(within(section).queryByRole('list', { name: 'Códigos de recuperación' })).toBeNull();
    expect(within(section).getByText('Activada.')).toBeVisible();
    expect(within(section).getByText('Te quedan 2 códigos de recuperación.')).toBeVisible();
    expect(calls).toEqual([
      { path: 'setup', body: { password: 'mala' } },
      { path: 'setup', body: { password: 'secreto' } },
      { path: 'enable', body: { code: '123456' } },
    ]);
  });

  it('se desactiva con la contraseña y un código', async () => {
    const user = userEvent.setup();
    const calls = mockTwoFactor(true);
    signInAs(fakeAdmin);
    renderApp('/ajustes');

    const section = await screen.findByRole('region', { name: 'Verificación en dos pasos' });
    expect(await within(section).findByText('Te quedan 8 códigos de recuperación.')).toBeVisible();
    await user.click(
      within(section).getByRole('button', { name: 'Desactivar la verificación en dos pasos' }),
    );
    await user.type(within(section).getByLabelText(/^Contraseña actual/), 'secreto');
    await user.type(
      within(section).getByLabelText(/^Código de la aplicación o de recuperación/),
      '0a1b2-c3d4e',
    );
    await user.click(
      within(section).getByRole('button', { name: 'Desactivar la verificación en dos pasos' }),
    );

    expect(
      await within(section).findByText('Verificación en dos pasos desactivada.'),
    ).toBeVisible();
    expect(await within(section).findByText('Desactivada.')).toBeVisible();
    expect(calls).toEqual([
      { path: 'disable', body: { password: 'secreto', code: '0a1b2-c3d4e' } },
    ]);
  });

  it('el alumnado no la ve', async () => {
    signInAs(fakeStudent);
    renderApp('/ajustes');
    await screen.findByRole('heading', { level: 1, name: 'Ajustes' });
    expect(screen.queryByRole('region', { name: 'Verificación en dos pasos' })).toBeNull();
  });
});

describe('quitar la verificación en dos pasos a otra cuenta', () => {
  it('la administración la quita tras confirmar', async () => {
    const user = userEvent.setup();
    const other = {
      id: '665f0000000000000000e002',
      name: 'Jefatura Activa Prueba',
      email: 'jefatura.activa@edu.gva.es',
      status: 'active' as const,
      locale: 'es' as const,
      headOfStudies: false,
      legacyManager: false,
    };
    const deleted: string[] = [];
    signInAs(fakeAdmin);
    mockAdminsApi([other]);
    server.use(
      http.delete('/api/v1/users/:id/2fa', ({ params }) => {
        deleted.push(String(params.id));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp('/admin/administracion');

    // Solo para las demás cuentas, nunca la propia.
    expect(
      await screen.findByRole('button', {
        name: 'Quitar la verificación en dos pasos Jefatura Activa Prueba',
      }),
    ).toBeVisible();
    expect(screen.getAllByRole('button', { name: /^Quitar la verificación/ })).toHaveLength(1);

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar la verificación en dos pasos Jefatura Activa Prueba',
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: '¿Quitar la verificación en dos pasos de Jefatura Activa Prueba?',
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Quitar la verificación en dos pasos' }),
    );
    expect(
      await screen.findByText(/Jefatura Activa Prueba ya puede entrar solo con su contraseña/),
    ).toBeVisible();
    expect(deleted).toEqual([other.id]);
  });
});
