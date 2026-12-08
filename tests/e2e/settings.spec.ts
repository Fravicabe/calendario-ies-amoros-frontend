import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { mockApi, student, teacher } from './mock-api';

// Verificación en dos pasos del personal.
test('activa la verificación en dos pasos y se ve accesible en claro y oscuro', async ({
  page,
}) => {
  await mockApi(page, { signedIn: true, as: teacher });
  await page.goto('/ajustes');
  await page.getByRole('button', { name: 'Activar la verificación en dos pasos' }).click();
  await page.getByLabel('Contraseña actual').fill('contraseña-correcta');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('link', { name: 'Abrir en la aplicación' })).toHaveAttribute(
    'href',
    /^otpauth:\/\/totp\//,
  );
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectAccessible(page);
  }
  await page.getByLabel('Código de 6 dígitos').fill('123456');
  await page.getByRole('button', { name: 'Activar', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Códigos de recuperación' })).toBeVisible();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectAccessible(page);
  }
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
