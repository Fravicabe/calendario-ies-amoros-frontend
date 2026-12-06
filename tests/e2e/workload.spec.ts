import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { mockApi, student, teacher } from './mock-api';

// P3 (T024, T025). Hoy es el miércoles 9 de diciembre de 2026.
const today = '2026-12-09';

test('el profesorado ve la carga de su curso, accesible en claro y oscuro', async ({ page }) => {
  await mockApi(page, { signedIn: true, as: teacher, calendar: { today } });

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/carga');
    await expect(page.getByRole('heading', { level: 1, name: 'Carga del curso' })).toBeVisible();
    const table = page.getByRole('table', { name: 'Carga de 1º DAW por semanas y días' });
    await expect(table).toBeVisible();
    await expect(table.getByRole('link', { name: '9 dic', exact: true })).toBeVisible();
    await expectAccessible(page);
    // La tabla se desplaza dentro de su caja; la página no.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }

  // Un día lleva a esa semana en el calendario.
  await page.getByRole('link', { name: '9 dic', exact: true }).click();
  await expect(page).toHaveURL(/\/calendario\?vista=semana&fecha=2026-12-09/);
});

test('el alumnado ve sus semanas más cargadas, accesibles en claro y oscuro', async ({ page }) => {
  await mockApi(page, { signedIn: true, as: student, calendar: { today } });

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/carga');
    await expect(page.getByRole('heading', { level: 1, name: 'Carga del curso' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Semanas más cargadas' })).toBeVisible();
    await expectAccessible(page);
  }
  await page.getByRole('button', { name: 'Ver las 8 semanas' }).click();
  await expect(
    page.getByRole('region', { name: 'Todas las semanas' }).getByRole('listitem'),
  ).toHaveCount(8);
  await expectAccessible(page);
});
