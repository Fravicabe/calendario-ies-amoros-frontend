import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { admin, mockApi, SETUP_TOKEN } from './mock-api';

// Primera configuración: crear la cuenta de administración y elegir su contraseña.
test('primera configuración: crear la cuenta de administración y activarla', async ({ page }) => {
  const api = await mockApi(page, { as: admin });

  await page.goto('/configurar');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Primera configuración' }),
  ).toBeVisible();
  await expect(page.getByText(/^Crea la primera cuenta de administración/)).toBeVisible();
  await expectAccessible(page);

  await page.getByLabel(/^Clave de configuración/).fill('clave inventada de configuración larga');
  await page.getByLabel(/^Tu nombre/).fill('Jefatura de Prueba');
  await page.getByLabel(/^Tu correo del centro/).fill('jefatura.prueba@edu.gva.es');
  await page.getByRole('button', { name: 'Crear la cuenta' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Cuenta creada' })).toBeFocused();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Elegir mi contraseña' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Activar tu cuenta' })).toBeVisible();
  await page.getByLabel(/^Tu nombre y apellidos/).fill('Jefatura de Prueba');
  await page.getByLabel(/^Contraseña nueva( \*)?$/).fill('una frase larga de prueba');
  await page.getByLabel(/^Repite la contraseña nueva/).fill('una frase larga de prueba');
  await page.getByRole('button', { name: 'Activar cuenta' }).click();

  await expect(page.getByRole('link', { name: 'Administración' })).toBeVisible();
  expect(api.requests.find((r) => r.path === '/setup/admin')?.body).toEqual({
    secret: 'clave inventada de configuración larga',
    name: 'Jefatura de Prueba',
    email: 'jefatura.prueba@edu.gva.es',
    locale: 'es',
  });
  expect(api.requests.find((r) => r.path === '/auth/activate')?.body).toEqual({
    token: SETUP_TOKEN,
    password: 'una frase larga de prueba',
    name: 'Jefatura de Prueba',
  });
});
