import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { admin, mockApi } from './mock-api';

// Ceder la administración: invitar a jefatura y retirar la cuenta provisional.
test('ceder la administración a otra persona', async ({ page }) => {
  const api = await mockApi(page, { signedIn: true, as: admin });

  await page.goto('/admin');
  await page.getByRole('link', { name: /se cede la administración/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Administración' })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Invitar a otra persona' }).click();
  await page.getByLabel(/^Nombre y apellidos/).fill('Jefatura Nueva Prueba');
  await page.getByLabel(/^Correo del centro/).fill('jefatura.nueva@edu.gva.es');
  await page.getByRole('button', { name: 'Invitar y enviar la invitación' }).click();
  await expect(page.getByRole('heading', { name: 'Jefatura Nueva Prueba' })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Retirar mi cuenta' }).click();
  await page.getByRole('button', { name: 'Sí, retirarla' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
  expect(api.requests.some((r) => r.method === 'DELETE' && r.path === `/admins/${admin.id}`)).toBe(
    true,
  );
});
