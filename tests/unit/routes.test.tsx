import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { api } from '../../src/api/client';
import { SESSION_KEY } from '../../src/features/auth/session';
import { fakeAdmin, fakeStudent, fakeTeacher } from '../mocks/data';
import { server } from '../mocks/server';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';

async function heading(name: string) {
  return screen.findByRole('heading', { level: 1, name });
}

describe('rutas protegidas por rol', () => {
  it('sin sesión, lleva a "Iniciar sesión"', async () => {
    const { router } = renderApp('/calendario');

    await heading('Iniciar sesión');
    expect(router.state.location.pathname).toBe('/entrar');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('la raíz lleva al calendario', async () => {
    signInAs(fakeStudent);
    const { router } = renderApp('/');

    await heading('Calendario');
    expect(router.state.location.pathname).toBe('/calendario');
  });

  it('el alumnado ve el calendario y solo los enlaces que le corresponden', async () => {
    signInAs(fakeStudent);
    renderApp('/calendario');

    await heading('Calendario');
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(nav).toHaveTextContent('Calendario');
    // Ajustes y cerrar sesión están en el menú de la cuenta, no en la navegación.
    expect(nav).not.toHaveTextContent('Ajustes');
    expect(nav).not.toHaveTextContent('Administración');
    expect(nav).toHaveTextContent('Carga del curso');
    expect(screen.getByRole('link', { name: 'Calendario' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it.each([
    ['/admin', fakeStudent],
    // La administración no lee la carga: es del profesorado y de la jefatura.
    ['/carga', fakeAdmin],
    ['/mi-curso', fakeAdmin],
  ])('en %s, un rol sin permiso ve "No tienes acceso"', async (path, user) => {
    signInAs(user);
    renderApp(path);

    await heading('No tienes acceso');
  });

  it.each([
    ['/admin', fakeAdmin, 'Panel de administración'],
    ['/carga', fakeTeacher, 'Carga del curso'],
    ['/carga', fakeStudent, 'Carga del curso'],
    ['/mi-curso', fakeTeacher, 'Mi curso'],
    ['/ajustes', fakeStudent, 'Ajustes'],
  ])('en %s, el rol con permiso entra', async (path, user, title) => {
    signInAs(user);
    renderApp(path);

    await heading(title);
    expect(document.title).toBe(`${title} · Calendario · IES Hermanos Amorós`);
  });

  it('la dirección antigua /preferencias lleva a Ajustes', async () => {
    signInAs(fakeStudent);
    const { router } = renderApp('/preferencias');

    await heading('Ajustes');
    expect(router.state.location.pathname).toBe('/ajustes');
  });

  it('tras iniciar sesión vuelve a la página que se pedía', async () => {
    const { router, queryClient } = renderApp('/carga');
    await heading('Iniciar sesión');

    signInAs(fakeTeacher);
    await queryClient.invalidateQueries({ queryKey: SESSION_KEY });

    await heading('Carga del curso');
    expect(router.state.location.pathname).toBe('/carga');
  });

  it('una dirección que no existe muestra "Página no encontrada"', async () => {
    renderApp('/no-existe');

    await heading('Página no encontrada');
  });

  it('si el servidor falla, ofrece volver a intentarlo', async () => {
    const user = userEvent.setup();
    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'Error' } }, { status: 500 }),
      ),
    );
    renderApp('/calendario');
    await heading('Algo ha fallado');

    signInAs(fakeStudent);
    await user.click(screen.getByRole('button', { name: 'Volver a intentarlo' }));

    await heading('Calendario');
  });
});

describe('expulsión al caducar la sesión', () => {
  it('si una petición con sesión recibe 401, vuelve a "Iniciar sesión" con un aviso', async () => {
    signInAs(fakeStudent);
    const { router } = renderApp('/calendario');
    await heading('Calendario');

    server.use(
      http.get('/api/v1/calendar', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Inicia sesión' } },
          { status: 401 },
        ),
      ),
    );
    await api.GET('/calendar', { params: { query: { from: '2027-01-01', to: '2027-01-31' } } });

    const notice = await screen.findByText(/Tu sesión ha caducado/);
    expect(notice.closest('[role="status"]')).not.toBeNull();
    expect(router.state.location.pathname).toBe('/entrar');
    expect(screen.queryByText(/Sesión de/)).not.toBeInTheDocument();
  });

  it('cerrar sesión lleva a "Iniciar sesión" sin aviso de caducidad', async () => {
    const user = userEvent.setup();
    server.use(http.post('/api/v1/auth/logout', () => new HttpResponse(null, { status: 204 })));
    signInAs(fakeStudent);
    const { router } = renderApp('/calendario');
    await heading('Calendario');

    await user.click(screen.getByRole('button', { name: 'Cuenta de Alumna de Prueba' }));
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    await heading('Iniciar sesión');
    expect(router.state.location.pathname).toBe('/entrar');
    expect(screen.queryByText(/Tu sesión ha caducado/)).not.toBeInTheDocument();
  });
});

describe('layout accesible', () => {
  it('las páginas con y sin sesión pasan axe (WCAG 2.1 AA)', async () => {
    const anonymous = renderApp('/entrar');
    await heading('Iniciar sesión');
    await expectNoA11yViolations(anonymous.container);
    anonymous.unmount();

    signInAs(fakeAdmin);
    const admin = renderApp('/admin');
    await heading('Panel de administración');
    await expectNoA11yViolations(admin.container);
  });

  it('tiene un enlace "Saltar al contenido" que apunta al contenido principal', async () => {
    signInAs(fakeStudent);
    renderApp('/calendario');
    await heading('Calendario');

    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute(
      'href',
      '#contenido',
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenido');
    expect(screen.getByRole('main')).toHaveAttribute('tabindex', '-1');
  });

  it('el enlace de saltar es lo primero al navegar con el teclado', async () => {
    const user = userEvent.setup();
    signInAs(fakeStudent);
    renderApp('/calendario');
    await heading('Calendario');

    await user.tab();

    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveFocus();
  });

  it('al cambiar de página, el foco pasa al contenido principal', async () => {
    const user = userEvent.setup();
    signInAs(fakeStudent);
    renderApp('/calendario');
    await heading('Calendario');

    await user.click(screen.getByRole('button', { name: 'Cuenta de Alumna de Prueba' }));
    await user.click(screen.getByRole('link', { name: 'Ajustes' }));

    await heading('Ajustes');
    expect(screen.getByRole('button', { name: 'Cuenta de Alumna de Prueba' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await waitFor(() => {
      expect(screen.getByRole('main')).toHaveFocus();
    });
  });
});

describe('menú de la cuenta', () => {
  it('está cerrado al principio, se abre con el botón y se cierra con Escape', async () => {
    const user = userEvent.setup();
    signInAs(fakeStudent);
    renderApp('/calendario');
    await heading('Calendario');
    const button = screen.getByRole('button', { name: 'Cuenta de Alumna de Prueba' });

    expect(button).toHaveAttribute('aria-expanded', 'false');
    // Las iniciales son decorativas (se pintan con CSS): el texto del botón es el nombre.
    expect(button).toHaveTextContent(/^Alumna de Prueba$/);
    expect(button.querySelector('[data-initials]')).toHaveAttribute('data-initials', 'AP');
    expect(screen.queryByRole('link', { name: 'Ajustes' })).not.toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Sesión de Alumna de Prueba')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('href', '/ajustes');

    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('se cierra al pulsar fuera', async () => {
    const user = userEvent.setup();
    signInAs(fakeStudent);
    renderApp('/calendario');
    await heading('Calendario');
    const button = screen.getByRole('button', { name: 'Cuenta de Alumna de Prueba' });

    await user.click(button);
    await user.click(screen.getByRole('main'));

    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('la administración tiene su entrada aparte; el profesorado no la ve', async () => {
    signInAs(fakeAdmin);
    const admin = renderApp('/calendario');
    await heading('Calendario');
    expect(screen.getByRole('link', { name: 'Administración' })).toHaveAttribute('href', '/admin');
    admin.unmount();

    signInAs(fakeTeacher);
    renderApp('/calendario');
    await heading('Calendario');
    expect(screen.queryByRole('link', { name: 'Administración' })).not.toBeInTheDocument();
  });
});
