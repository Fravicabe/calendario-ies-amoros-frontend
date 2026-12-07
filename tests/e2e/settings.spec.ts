import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { mockApi, student } from './mock-api';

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
