import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { admin, mockApi } from './mock-api';

// P7.6: la portada del panel es un resumen con estadísticas para jefatura.
test('resumen con estadísticas: accesible, en claro y oscuro, y sin desbordar la pantalla', async ({
  page,
}) => {
  await mockApi(page, { signedIn: true, as: admin });

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/admin');
    await expect(page.getByRole('list', { name: 'Cifras clave' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Avisos para jefatura' })).toContainText(
      '4 exámenes y el límite es 3',
    );
    await expectAccessible(page);
  }

  // La tabla de carga se desplaza dentro de su caja; la página no.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // Desde el menú lateral se llega a cada sección y se vuelve al resumen.
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await menu.getByRole('link', { name: 'Límites de carga' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Límites de carga' })).toBeVisible();
  await menu.getByRole('link', { name: 'Resumen' }).click();
  await expect(page.getByRole('list', { name: 'Cifras clave' })).toBeVisible();
});
