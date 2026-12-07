import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { admin, mockApi } from './mock-api';

// T034 (P8): la jefatura revisa los festivos, añade un día de libre disposición y lo deshace.
test('P8 · calendario escolar: añadir un día de libre disposición y deshacerlo', async ({
  page,
}) => {
  const api = await mockApi(page, { signedIn: true, as: admin });
  const now = new Date();
  const start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;

  await page.goto('/admin');
  await page.getByRole('link', { name: /^Calendario escolar/ }).click();
  await expect(page).toHaveURL(/\/admin\/calendario-escolar/);
  await expect(page.getByRole('heading', { level: 2, name: '2 días no lectivos' })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 3, name: 'Día de la Comunitat Valenciana' }),
  ).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Añadir un día no lectivo' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Añadir un día no lectivo' }),
  ).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel(/^Nombre en castellano/).fill('Día de libre disposición');
  await page.getByLabel(/^Primer día/).fill(`${String(start)}-11-02`);
  await page.getByRole('button', { name: 'Añadir el día' }).click();

  await expect(page.getByRole('status')).toContainText('Día «Día de libre disposición» añadido.');
  await expect(page.getByRole('heading', { level: 2, name: '3 días no lectivos' })).toBeVisible();
  const post = api.requests.find((r) => r.method === 'POST' && r.path.endsWith('/days'));
  expect(post?.body).toEqual({
    from: `${String(start)}-11-02`,
    name: { es: 'Día de libre disposición' },
    scope: 'school',
  });
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByText('Cambio deshecho.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: '2 días no lectivos' })).toBeVisible();
});
