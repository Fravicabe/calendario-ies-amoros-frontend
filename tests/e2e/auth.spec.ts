import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { CSRF, mockApi } from './mock-api';

const TOKEN = 'b'.repeat(40) + '_-7';

test.describe('P4 · inicio de sesión y activación de cuenta', () => {
  test('sin sesión, el calendario lleva a "Iniciar sesión", y al entrar vuelve a él', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      // Los 401 esperados (sin sesión, contraseña incorrecta) también salen en la consola.
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
        errors.push(message.text());
      }
    });
    const api = await mockApi(page);

    await page.goto('/calendario');
    await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
    await expect(page).toHaveURL(/\/entrar$/);
    await expectAccessible(page);

    await page.getByLabel(/^Correo del centro/).fill('alumna.prueba@alu.edu.gva.es');
    await page.getByLabel(/^Contraseña( \*)?$/).fill('mal');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('alert')).toContainText('Correo o contraseña incorrectos.');
    await expectAccessible(page);

    await page.getByLabel(/^Contraseña( \*)?$/).fill('contraseña-correcta');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();
    await expect(page).toHaveURL(/\/calendario$/);
    const account = page.getByRole('button', { name: 'Cuenta de Alumna de Prueba' });
    await expect(account).toBeVisible();
    await expectAccessible(page);

    await account.click();
    await expect(page.getByText('Sesión de Alumna de Prueba')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
    const logout = api.requests.find((r) => r.path === '/auth/logout');
    expect(logout?.csrf).toBe(CSRF);
    // Ningún aviso de la CSP ni otros errores en la consola.
    expect(errors).toEqual([]);
  });

  test('activa la cuenta desde el enlace, también tras recargar la página', async ({ page }) => {
    const api = await mockApi(page);

    await page.goto(`/activar#${TOKEN}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Activar tu cuenta' })).toBeVisible();
    await expectAccessible(page);

    // Recargar (o «Abrir en el navegador» desde WhatsApp) no deja el enlace sin código.
    await page.reload();
    await expect(page.getByRole('button', { name: 'Activar cuenta' })).toBeVisible();

    await page.getByLabel(/^Tu nombre y apellidos/).fill('Ana García López');
    await page.getByLabel(/^Contraseña nueva( \*)?$/).fill('una frase larga de prueba');
    await page.getByLabel(/^Repite la contraseña nueva/).fill('una frase larga de prueba');
    await page.getByRole('button', { name: 'Activar cuenta' }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();
    await expect(page).toHaveURL(/\/calendario$/);
    expect(api.requests.find((r) => r.path === '/auth/activate')?.body).toEqual({
      token: TOKEN,
      password: 'una frase larga de prueba',
      name: 'Ana García López',
    });
  });

  test('con teclado: "Saltar al contenido" es lo primero y lleva al contenido', async ({
    page,
  }) => {
    await mockApi(page, { signedIn: true });
    await page.goto('/calendario');
    await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Saltar al contenido' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });

  test('cabe en la pantalla sin desplazamiento horizontal', async ({ page }) => {
    await mockApi(page);
    await page.goto('/entrar');
    await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
