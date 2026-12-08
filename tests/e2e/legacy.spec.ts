import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { admin, mockApi } from './mock-api';

// Spec 002 · Legado: avisos en el calendario, catálogo con ranking, pedir y gestión.
test('el alumnado ve los avisos, el catálogo con el ranking y pide un libro', async ({ page }) => {
  await mockApi(page, { signedIn: true, calendar: { today: '2026-12-08' } });

  await page.goto('/calendario');
  await expect(page.getByText('Legado: toca devolver')).toBeVisible();
  await expect(page.getByText(/En Legado hay 1 objeto de IPE II para tu curso/)).toBeVisible();
  await page.getByRole('link', { name: 'Ver en Legado' }).click();

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.getByRole('heading', { level: 1, name: 'Legado' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Promociones que más han donado' }),
    ).toBeVisible();
    await expectAccessible(page);
  }

  await page.getByRole('link', { name: 'Libro de IPE II' }).click();
  await page.getByLabel(/¿Para qué lo necesitas\?/).fill('No tengo el libro');
  await page.getByRole('button', { name: 'Pedir' }).click();
  await expect(page.getByText('Puesto en la cola: 1')).toBeVisible();
  await expectAccessible(page);
});

test('la gestión muestra cifras y préstamos, accesible en claro y oscuro', async ({ page }) => {
  await mockApi(page, { signedIn: true, as: admin });
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/legado/gestion');
    await expect(page.getByRole('heading', { level: 1, name: 'Gestión de Legado' })).toBeVisible();
    await expect(page.getByText('420 €')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Préstamos en plazo' })).toContainText(
      'Alumna de Prueba',
    );
    await expectAccessible(page);
  }
});
