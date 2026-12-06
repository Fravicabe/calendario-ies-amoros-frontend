import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { mockApi } from './mock-api';

test.describe('modo oscuro', () => {
  test('sigue al dispositivo desde el primer pintado y cumple el contraste', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
        errors.push(message.text());
      }
    });
    await mockApi(page);

    await page.goto('/entrar');
    await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const background = await page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    );
    expect(background).toBe('rgb(18, 20, 23)');
    await expectAccessible(page);

    // Con error de contraseña también: los avisos tienen sus propios colores.
    await page.getByLabel(/^Correo del centro/).fill('alumna.prueba@alu.edu.gva.es');
    await page.getByLabel(/^Contraseña( \*)?$/).fill('mal');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expectAccessible(page);

    // theme.js se carga sin chocar con la CSP.
    expect(errors).toEqual([]);
  });

  test('se puede fijar en Preferencias y se recuerda al recargar', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await mockApi(page, { signedIn: true });

    await page.goto('/preferencias');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('radio', { name: 'Oscuro' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expectAccessible(page);

    await page.reload();
    await expect(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('radio', { name: 'Automático (como el dispositivo)' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
