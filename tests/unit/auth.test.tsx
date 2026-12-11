import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ApiError, getCsrfToken } from '../../src/api/client';
import { i18n } from '../../src/i18n';
import { errorMessage } from '../../src/api/error-message';
import { fakeCourse, fakeCsrfToken, fakeStudent, fakeTeacher } from '../mocks/data';
import { server } from '../mocks/server';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';

// Formato anterior (base64url): sigue valiendo hasta que caduque.
const TOKEN = 'a'.repeat(40) + '_-9';
// Formato actual: 64 caracteres hexadecimales, sin «_» ni «-» que Discord pueda romper.
const HEX_TOKEN = '0123456789abcdef'.repeat(4);
const GOOD_PASSWORD = 'una frase larga de prueba';

function apiError(status: number, code: string) {
  return HttpResponse.json({ error: { code, message: code } }, { status });
}

/** Devuelve las peticiones POST recibidas en una ruta, con su cuerpo. */
function capturePosts(path: string, respond: () => Response) {
  const bodies: unknown[] = [];
  server.use(
    http.post(`/api/v1${path}`, async ({ request }) => {
      bodies.push(await request.json());
      return respond();
    }),
  );
  return bodies;
}

describe('inicio de sesión', () => {
  it('entra con correo y contraseña y llega al calendario', async () => {
    const user = userEvent.setup();
    const bodies = capturePosts('/auth/login', () => {
      signInAs(fakeStudent, [fakeCourse]);
      return HttpResponse.json({ user: fakeStudent, csrfToken: fakeCsrfToken });
    });
    const { router } = renderApp('/entrar');
    await screen.findByRole('heading', { name: 'Iniciar sesión' });

    await user.type(screen.getByLabelText(/Correo del centro/), `  ${fakeStudent.email} `);
    await user.type(screen.getByLabelText(/^Contraseña/), 'secreto');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await screen.findByRole('heading', { level: 1, name: 'Calendario' });
    expect(router.state.location.pathname).toBe('/calendario');
    expect(bodies).toEqual([{ email: fakeStudent.email, password: 'secreto' }]);
    expect(getCsrfToken()).toBe(fakeCsrfToken);
    expect(screen.getByText('Sesión de Alumna de Prueba')).toBeInTheDocument();
  });

  it('vuelve a la página que se pidió antes de iniciar sesión', async () => {
    const user = userEvent.setup();
    capturePosts('/auth/login', () => {
      signInAs(fakeTeacher);
      return HttpResponse.json({ user: fakeTeacher, csrfToken: fakeCsrfToken });
    });
    const { router } = renderApp('/carga');
    await screen.findByRole('heading', { name: 'Iniciar sesión' });

    await user.type(screen.getByLabelText(/Correo del centro/), fakeTeacher.email);
    await user.type(screen.getByLabelText(/^Contraseña/), 'secreto');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await screen.findByRole('heading', { level: 1, name: 'Carga del curso' });
    expect(router.state.location.pathname).toBe('/carga');
  });

  it('comprueba los campos antes de enviar nada', async () => {
    const user = userEvent.setup();
    const bodies = capturePosts('/auth/login', () => HttpResponse.json({}));
    renderApp('/entrar');
    await screen.findByRole('heading', { name: 'Iniciar sesión' });

    await user.type(screen.getByLabelText(/Correo del centro/), 'no-es-un-correo');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByLabelText(/Correo del centro/)).toHaveAccessibleDescription(
      /Escribe un correo válido/,
    );
    expect(screen.getByLabelText(/^Contraseña/)).toHaveAccessibleDescription(
      'Escribe la contraseña.',
    );
    expect(bodies).toEqual([]);
  });

  it.each([
    ['INVALID_CREDENTIALS', 401, 'Correo o contraseña incorrectos.'],
    ['TOO_MANY_ATTEMPTS', 429, 'Demasiados intentos. Espera unos minutos y vuelve a probar.'],
  ])('explica el error %s del backend', async (code, status, message) => {
    const user = userEvent.setup();
    capturePosts('/auth/login', () => apiError(status, code));
    const { container } = renderApp('/entrar');
    await screen.findByRole('heading', { name: 'Iniciar sesión' });

    await user.type(screen.getByLabelText(/Correo del centro/), fakeStudent.email);
    await user.type(screen.getByLabelText(/^Contraseña/), 'mala');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    await expectNoA11yViolations(container);
  });

  it('permite mostrar la contraseña escrita', async () => {
    const user = userEvent.setup();
    renderApp('/entrar');
    await screen.findByRole('heading', { name: 'Iniciar sesión' });
    const input = screen.getByLabelText(/^Contraseña/);
    const toggle = screen.getByRole('button', { name: 'Mostrar contraseña' });

    expect(input).toHaveAttribute('type', 'password');
    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('usa autocompletado para que funcionen los gestores de contraseñas', async () => {
    renderApp('/entrar');
    await screen.findByRole('heading', { name: 'Iniciar sesión' });

    expect(screen.getByLabelText(/Correo del centro/)).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText(/^Contraseña/)).toHaveAttribute(
      'autocomplete',
      'current-password',
    );
  });
});

describe('activación de la cuenta', () => {
  it('mantiene el token hasta activar, activa la cuenta y entra al calendario', async () => {
    const user = userEvent.setup();
    const bodies = capturePosts('/auth/activate', () => {
      signInAs(fakeStudent, [fakeCourse]);
      return HttpResponse.json({ user: fakeStudent, csrfToken: fakeCsrfToken });
    });
    const { router, container } = renderApp(`/activar#${TOKEN}`);
    await screen.findByRole('heading', { name: 'Activar tu cuenta' });
    // Se queda en la dirección: recargar o abrirlo en otro navegador sigue funcionando.
    expect(router.state.location.hash).toBe(`#${TOKEN}`);
    await expectNoA11yViolations(container);

    await user.type(screen.getByLabelText(/^Tu nombre y apellidos/), '  Ana García López ');
    await user.type(screen.getByLabelText(/^Contraseña nueva/), GOOD_PASSWORD);
    await user.type(screen.getByLabelText(/^Repite la contraseña nueva/), GOOD_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Activar cuenta' }));

    await screen.findByRole('heading', { level: 1, name: 'Calendario' });
    expect(bodies).toEqual([{ token: TOKEN, password: GOOD_PASSWORD, name: 'Ana García López' }]);
    // La entrada del historial con el token se sustituye al activar.
    expect(router.state.location.hash).toBe('');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('acepta los enlaces nuevos, en hexadecimal', async () => {
    const user = userEvent.setup();
    const bodies = capturePosts('/auth/activate', () => {
      signInAs(fakeStudent, [fakeCourse]);
      return HttpResponse.json({ user: fakeStudent, csrfToken: fakeCsrfToken });
    });
    renderApp(`/activar#${HEX_TOKEN}`);

    await user.type(await screen.findByLabelText(/^Tu nombre y apellidos/), 'Ana García López');
    await user.type(screen.getByLabelText(/^Contraseña nueva/), GOOD_PASSWORD);
    await user.type(screen.getByLabelText(/^Repite la contraseña nueva/), GOOD_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Activar cuenta' }));

    await screen.findByRole('heading', { level: 1, name: 'Calendario' });
    expect(bodies).toEqual([
      { token: HEX_TOKEN, password: GOOD_PASSWORD, name: 'Ana García López' },
    ]);
  });

  it.each([
    '',
    '#corto',
    `#${HEX_TOKEN.slice(1)}`,
    `#${HEX_TOKEN.toUpperCase()}`,
    `#${'a'.repeat(42)}$`,
  ])('con un enlace cortado (%s) explica que lo abra entero o pida otro', async (hash) => {
    renderApp(`/activar${hash}`);

    expect(
      await screen.findByText(/Este enlace está incompleto: le falta el código del final\./),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Activar cuenta' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
      'href',
      '/entrar',
    );
  });

  it('pide el nombre real y no envía nada sin él', async () => {
    const user = userEvent.setup();
    const bodies = capturePosts('/auth/activate', () => HttpResponse.json({}));
    const { container } = renderApp(`/activar#${TOKEN}`);
    await screen.findByRole('heading', { name: 'Activar tu cuenta' });
    const name = screen.getByLabelText(/^Tu nombre y apellidos/);
    expect(name).toHaveAttribute('autocomplete', 'name');
    expect(name).toHaveAccessibleDescription(/tu profesor o profesora lo puede corregir/);

    await user.type(name, '   ');
    await user.type(screen.getByLabelText(/^Contraseña nueva/), GOOD_PASSWORD);
    await user.type(screen.getByLabelText(/^Repite la contraseña nueva/), GOOD_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Activar cuenta' }));

    expect(name).toHaveAccessibleDescription(/Escribe tu nombre y apellidos\./);
    expect(bodies).toEqual([]);
    await expectNoA11yViolations(container);
  });

  it('comprueba la longitud y que las dos contraseñas coincidan', async () => {
    const user = userEvent.setup();
    const bodies = capturePosts('/auth/activate', () => HttpResponse.json({}));
    renderApp(`/activar#${TOKEN}`);
    await screen.findByRole('heading', { name: 'Activar tu cuenta' });
    const password = screen.getByLabelText(/^Contraseña nueva/);
    const repeat = screen.getByLabelText(/^Repite la contraseña nueva/);
    const submit = screen.getByRole('button', { name: 'Activar cuenta' });

    await user.click(submit);
    expect(password).toHaveAccessibleDescription(/Escribe la contraseña nueva\./);

    await user.type(password, 'corta');
    await user.click(submit);
    expect(password).toHaveAccessibleDescription(/al menos 12 caracteres\./);

    await user.clear(password);
    await user.type(password, GOOD_PASSWORD);
    await user.type(repeat, 'otra frase distinta');
    await user.click(submit);
    expect(repeat).toHaveAccessibleDescription('Las dos contraseñas no coinciden.');

    await user.clear(password);
    await user.type(password, 'x'.repeat(129));
    await user.click(submit);
    expect(password).toHaveAccessibleDescription(/más de 128 caracteres\./);
    expect(bodies).toEqual([]);
  });

  it.each([
    ['PASSWORD_PWNED', 'Esa contraseña aparece en filtraciones de datos conocidas. Elige otra.'],
    ['INVALID_INVITATION', 'El enlace de invitación no es válido o ha caducado.'],
  ])('explica el error %s del backend', async (code, message) => {
    const user = userEvent.setup();
    capturePosts('/auth/activate', () => apiError(400, code));
    renderApp(`/activar#${TOKEN}`);
    await screen.findByRole('heading', { name: 'Activar tu cuenta' });

    await user.type(screen.getByLabelText(/^Tu nombre y apellidos/), 'Ana García López');
    await user.type(screen.getByLabelText(/^Contraseña nueva/), GOOD_PASSWORD);
    await user.type(screen.getByLabelText(/^Repite la contraseña nueva/), GOOD_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Activar cuenta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('si el enlace ya se usó, ofrece iniciar sesión', async () => {
    const user = userEvent.setup();
    capturePosts('/auth/activate', () => apiError(400, 'INVALID_INVITATION'));
    renderApp(`/activar#${TOKEN}`);
    await screen.findByRole('heading', { name: 'Activar tu cuenta' });

    await user.type(screen.getByLabelText(/^Tu nombre y apellidos/), 'Ana García López');
    await user.type(screen.getByLabelText(/^Contraseña nueva/), GOOD_PASSWORD);
    await user.type(screen.getByLabelText(/^Repite la contraseña nueva/), GOOD_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Activar cuenta' }));

    const alert = await screen.findByRole('alert');
    expect(
      within(alert).getByRole('link', { name: '¿Ya activaste la cuenta? Inicia sesión.' }),
    ).toHaveAttribute('href', '/entrar');
  });
});

describe('cambio de contraseña', () => {
  async function openChangePassword() {
    signInAs(fakeStudent);
    const view = renderApp('/ajustes');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('link', { name: 'Cambiar la contraseña' }));
    await screen.findByRole('heading', { level: 1, name: 'Cambiar la contraseña' });
    return { ...view, user };
  }

  async function fill(user: ReturnType<typeof userEvent.setup>, current: string) {
    if (current) await user.type(screen.getByLabelText(/^Contraseña actual/), current);
    await user.type(screen.getByLabelText(/^Contraseña nueva/), GOOD_PASSWORD);
    await user.type(screen.getByLabelText(/^Repite la contraseña nueva/), GOOD_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  }

  it('cambia la contraseña, avisa de que se cierran las otras sesiones y vacía el formulario', async () => {
    const bodies = capturePosts('/auth/password', () =>
      HttpResponse.json({ csrfToken: 'token-nuevo' }),
    );
    const { user, container } = await openChangePassword();

    await fill(user, 'la-actual');

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Contraseña cambiada. Hemos cerrado tu sesión en los demás dispositivos.',
    );
    expect(bodies).toEqual([{ currentPassword: 'la-actual', newPassword: GOOD_PASSWORD }]);
    expect(getCsrfToken()).toBe('token-nuevo');
    expect(screen.getByLabelText(/^Contraseña actual/)).toHaveValue('');
    await expectNoA11yViolations(container);
  });

  it('explica si la contraseña actual no es correcta', async () => {
    capturePosts('/auth/password', () => apiError(400, 'WRONG_CURRENT_PASSWORD'));
    const { user } = await openChangePassword();

    await fill(user, 'equivocada');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La contraseña actual no es correcta.',
    );
  });

  it('pide la contraseña actual antes de enviar', async () => {
    const bodies = capturePosts('/auth/password', () => HttpResponse.json({}));
    const { user } = await openChangePassword();

    await fill(user, '');

    expect(screen.getByLabelText(/^Contraseña actual/)).toHaveAccessibleDescription(
      'Escribe la contraseña.',
    );
    expect(bodies).toEqual([]);
  });
});

describe('mensajes de error', () => {
  it('usa un mensaje genérico para errores que la interfaz no conoce', () => {
    const t = i18n.t.bind(i18n);
    expect(errorMessage(t, new ApiError(500, 'INTERNAL', 'x'))).toBe(
      'Algo ha fallado. Vuelve a intentarlo en un momento.',
    );
    expect(errorMessage(t, new Error('x'))).toBe(
      'Algo ha fallado. Vuelve a intentarlo en un momento.',
    );
    expect(errorMessage(t, new ApiError(0, 'NETWORK_ERROR', 'x'))).toBe(
      'No se puede conectar con el servidor. Comprueba tu conexión.',
    );
  });
});
