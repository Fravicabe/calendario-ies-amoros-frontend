import { expect, test, type Locator, type Page } from '@playwright/test';
import { admin, mockApi, teacher } from './mock-api';

// Los enlaces con aspecto de botón (p. ej. «Invitar alumnos») no deben heredar el color de
// a:hover: en ambos temas coincidía con el fondo del botón y el texto desaparecía.

function luminance([r, g, b]: number[]): number {
  const [lr = 0, lg = 0, lb = 0] = [r ?? 0, g ?? 0, b ?? 0].map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: number[], b: number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

async function hoverContrast(page: Page, link: Locator): Promise<number> {
  await link.hover();
  // Espera a que termine cualquier transición antes de medir.
  await page.waitForTimeout(250);
  const { color, background } = await link.evaluate((element) => {
    const style = getComputedStyle(element);
    return { color: style.color, background: style.backgroundColor };
  });
  const rgb = (value: string) => (value.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
  return contrast(rgb(color), rgb(background));
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`enlaces con aspecto de botón (${theme === 'light' ? 'claro' : 'oscuro'})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    test('«Dar de alta a un profesor» se lee al pasar el ratón', async ({ page }) => {
      await mockApi(page, { signedIn: true, as: admin });
      await page.goto('/admin/profesorado');
      const link = page.getByRole('link', { name: 'Dar de alta a un profesor' });
      await expect(link).toBeVisible();
      expect(await hoverContrast(page, link)).toBeGreaterThanOrEqual(4.5);
    });

    test('«Invitar alumnos» se lee al pasar el ratón', async ({ page }) => {
      await mockApi(page, { signedIn: true, as: teacher });
      await page.goto('/mi-curso');
      const link = page.getByRole('link', { name: 'Invitar alumnos' }).first();
      await expect(link).toBeVisible();
      expect(await hoverContrast(page, link)).toBeGreaterThanOrEqual(4.5);
    });
  });
}
