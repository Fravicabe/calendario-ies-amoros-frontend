import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { course, CSRF, mockApi, teacher } from './mock-api';

// T015 (P4): el profesor pega una lista de correos, ve el informe y retira a un alumno.
test.describe('P4 · admitir y retirar alumnos', () => {
  test('pega una lista, ve los correos rechazados y retira a un alumno', async ({ page }) => {
    const api = await mockApi(page, { signedIn: true, as: teacher });

    await page.goto('/mi-curso');
    await expect(page.getByRole('heading', { level: 1, name: 'Alumnado de 1º DAW' })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/mi-curso/${course.id}$`));
    await expectAccessible(page);

    await page.getByRole('link', { name: 'Invitar alumnos' }).click();
    await page
      .getByLabel('Correos del alumnado')
      .fill('nuevo.uno@alu.edu.gva.es\nalguien@gmail.com, nuevo.dos@alu.edu.gva.es');
    await expect(page.getByText('3 correos detectados.')).toBeVisible();
    await page.getByRole('button', { name: 'Invitar 3 alumnos' }).click();

    const summary = page.getByRole('status').filter({ hasText: 'Resultado' });
    await expect(summary).toContainText('2 alumnos nuevos invitados.');
    await expect(summary).toContainText('1 correo rechazado');
    await expect(page.getByText('Rechazado: no es un correo @alu.edu.gva.es')).toBeVisible();
    expect(
      api.requests.find((r) => r.method === 'POST' && r.path.endsWith('/students'))?.csrf,
    ).toBe(CSRF);
    await expectAccessible(page);

    await page.getByRole('link', { name: 'Volver a 1º DAW' }).click();
    await page.getByRole('button', { name: 'Retirar del curso Ana Activa Prueba' }).click();
    const dialog = page.getByRole('dialog', { name: '¿Retirar a Ana Activa Prueba?' });
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Sí, retirar' }).click();

    await expect(page.getByText('Ana Activa Prueba ya no está en el curso.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Ana Activa Prueba' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 3, name: 'nuevo.uno' })).toBeVisible();
    await expectAccessible(page);
  });
});
