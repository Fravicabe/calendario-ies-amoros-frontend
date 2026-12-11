import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { mockApi, student, teacher } from './mock-api';

// Verificación en dos pasos del personal: oculta por ahora (feature-flags.ts).
test('el personal no ve la verificación en dos pasos mientras está oculta', async ({ page }) => {
  await mockApi(page, { signedIn: true, as: teacher });
  await page.goto('/ajustes');
  await expect(page.getByRole('link', { name: 'Cambiar la contraseña' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Activar la verificación en dos pasos' }),
  ).toHaveCount(0);
});

// «Añadir a mi calendario» (T029).
test('crea el enlace iCal y se ve accesible en claro y oscuro', async ({ page }) => {
  await mockApi(page, { signedIn: true, as: student });
  await page.goto('/ajustes');
  await page.getByRole('button', { name: 'Crear mi enlace' }).click();
  await expect(page.getByLabel('Tu enlace')).toHaveValue(/\/api\/v1\/ical\/e{64}\.ics$/);
  await expect(page.getByRole('link', { name: 'Abrir en mi calendario' })).toHaveAttribute(
    'href',
    /^webcal:/,
  );
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectAccessible(page);
  }
});
