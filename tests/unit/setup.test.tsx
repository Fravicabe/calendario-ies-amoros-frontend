import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { i18n } from '../../src/i18n';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp } from '../helpers/render-app';
import { server } from '../mocks/server';

// Primera configuración. Solo datos inventados.
const LINK = `${window.location.origin}/activar#${'a'.repeat(43)}`;
const SECRET = 'clave inventada de configuración larga';
const CREATED = { link: LINK, expiresAt: '2026-12-13T10:00:00.000Z' };

function mockSetup(available: boolean, respond?: () => Response) {
  const bodies: unknown[] = [];
  server.use(
    http.get('/api/v1/setup', () => HttpResponse.json({ available })),
    http.post('/api/v1/setup/admin', async ({ request }) => {
      bodies.push(await request.json());
      return respond?.() ?? HttpResponse.json(CREATED, { status: 201 });
    }),
  );
  return bodies;
}

const field = (name: RegExp) => screen.getByLabelText(name);

describe('primera configuración', () => {
  it('crea la cuenta y lleva a elegir la contraseña, y pasa axe', async () => {
    const bodies = mockSetup(true);
    const user = userEvent.setup();
    const { container } = renderApp('/configurar');
    await screen.findByRole('heading', { level: 1, name: 'Primera configuración' });
    await screen.findByText(/^Crea la primera cuenta de administración/);
    await expectNoA11yViolations(container);

    await user.type(field(/^Clave de configuración/), SECRET);
    await user.type(field(/^Tu nombre/), 'Jefatura Inventada');
    await user.type(field(/^Tu correo del centro/), 'Jefatura.Inventada@edu.gva.es');
    await user.click(screen.getByRole('button', { name: 'Crear la cuenta' }));

    const title = await screen.findByRole('heading', { level: 1, name: 'Cuenta creada' });
    expect(title).toHaveFocus();
    expect(screen.getByText(/^Ahora elige tu contraseña\. El enlace caduca el 13/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Elegir mi contraseña' })).toHaveAttribute(
      'href',
      LINK,
    );
    expect(bodies).toEqual([
      {
        secret: SECRET,
        name: 'Jefatura Inventada',
        email: 'jefatura.inventada@edu.gva.es',
        locale: 'es',
      },
    ]);
    await expectNoA11yViolations(container);
  });

  it('comprueba los campos antes de enviar', async () => {
    const bodies = mockSetup(true);
    const user = userEvent.setup();
    renderApp('/configurar');
    await user.click(await screen.findByRole('button', { name: 'Crear la cuenta' }));
    expect(field(/^Clave de configuración/)).toHaveAccessibleDescription(
      /Escribe la clave de configuración\./,
    );
    expect(field(/^Tu nombre/)).toHaveAccessibleDescription(/Escribe tu nombre\./);

    await user.type(field(/^Tu correo del centro/), 'jefatura@gmail.com');
    await user.click(screen.getByRole('button', { name: 'Crear la cuenta' }));
    expect(field(/^Tu correo del centro/)).toHaveAccessibleDescription(
      /Escribe un correo del centro: @edu\.gva\.es o @alu\.edu\.gva\.es\./,
    );
    expect(bodies).toEqual([]);
  });

  it('acepta un correo de alumnado para la cuenta provisional', async () => {
    const bodies = mockSetup(true);
    const user = userEvent.setup();
    renderApp('/configurar');
    await user.type(await screen.findByLabelText(/^Clave de configuración/), SECRET);
    await user.type(field(/^Tu nombre/), 'Alumno que mantiene la app');
    await user.type(field(/^Tu correo del centro/), 'alumno.mantiene@alu.edu.gva.es');
    await user.click(screen.getByRole('button', { name: 'Crear la cuenta' }));
    await screen.findByRole('heading', { level: 1, name: 'Cuenta creada' });
    expect(bodies).toEqual([expect.objectContaining({ email: 'alumno.mantiene@alu.edu.gva.es' })]);
  });

  it('avisa si la clave no es correcta', async () => {
    mockSetup(true, () =>
      HttpResponse.json({ error: { code: 'INVALID_SETUP_SECRET', message: 'x' } }, { status: 401 }),
    );
    const user = userEvent.setup();
    renderApp('/configurar');
    await user.type(await screen.findByLabelText(/^Clave de configuración/), 'mala');
    await user.type(field(/^Tu nombre/), 'Jefatura Inventada');
    await user.type(field(/^Tu correo del centro/), 'jefatura.inventada@edu.gva.es');
    await user.click(screen.getByRole('button', { name: 'Crear la cuenta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La clave de configuración no es correcta.',
    );
  });

  it('si ya hay administración o no está activada, manda a iniciar sesión', async () => {
    mockSetup(false);
    renderApp('/configurar');
    expect(await screen.findByText(/^La primera configuración no está disponible/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
      'href',
      '/entrar',
    );
    expect(screen.queryByRole('button', { name: 'Crear la cuenta' })).toBeNull();
  });

  it('está traducida', async () => {
    mockSetup(true);
    await i18n.changeLanguage('ca-valencia');
    try {
      renderApp('/configurar');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Primera configuració' }),
      ).toBeVisible();
      expect(await screen.findByLabelText(/^Clau de configuració/)).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage('es');
    }
  });
});
