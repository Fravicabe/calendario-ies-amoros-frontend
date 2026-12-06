import { expect, test } from '@playwright/test';
import { expectAccessible } from './a11y';
import { admin, CSRF, mockApi } from './mock-api';

// T014 (P7): la jefatura crea un curso con el asistente y cambia un límite y lo deshace.
test.describe('P7 · panel de administración', () => {
  test('crea un curso con el asistente de 3 pasos', async ({ page }) => {
    const api = await mockApi(page, { signedIn: true, as: admin });

    await page.goto('/admin');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Panel de administración' }),
    ).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('link', { name: /^Cursos/ }).click();
    await expect(page.getByText(/Todavía no hay cursos/)).toBeVisible();
    await page.getByRole('link', { name: 'Añadir un curso' }).click();

    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      'Paso 1 de 3: Nombre del curso',
    );
    await expectAccessible(page);
    await page.getByLabel(/^Nombre del curso/).fill('1º DAW');
    await page.getByLabel(/^Ciclo/).fill('DAW');
    await page.getByRole('button', { name: 'Siguiente' }).click();

    const step2 = page.getByRole('heading', { level: 2 });
    await expect(step2).toHaveText('Paso 2 de 3: Tutor o tutora');
    await expect(step2).toBeFocused();
    await page.getByRole('radio', { name: /Marta Tutora Prueba/ }).check();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Siguiente' }).click();

    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      'Paso 3 de 3: Revisar y crear',
    );
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Crear el curso' }).click();

    await expect(page.getByRole('status')).toContainText('Curso «1º DAW» creado.');
    await expect(page.getByText('Tutoría: Marta Tutora Prueba')).toBeVisible();
    const post = api.requests.find((r) => r.path === '/courses' && r.method === 'POST');
    expect(post?.csrf).toBe(CSRF);
    await expectAccessible(page);
  });

  test('los botones del panel miden al menos 48 px y el texto 18 px', async ({ page }) => {
    await mockApi(page, { signedIn: true, as: admin });
    await page.goto('/admin/limites');
    const save = page.getByRole('button', { name: 'Guardar cambios' });
    await expect(save).toBeVisible();
    const box = await save.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(48);
    const size = await page
      .getByText(/^Cuando un profesor pone un examen/)
      .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(size).toBeGreaterThanOrEqual(18);
  });

  test('cambia un límite, confirma y lo deshace', async ({ page }) => {
    const api = await mockApi(page, { signedIn: true, as: admin });
    await page.goto('/admin/limites');
    const week = page.getByRole('spinbutton', { name: /^Exámenes por semana/ });
    await expect(week).toHaveValue('3');
    await expectAccessible(page);

    await week.fill('4');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    const dialog = page.getByRole('dialog', { name: '¿Guardar estos cambios?' });
    await expect(dialog).toContainText('Exámenes por semana: de 3 a 4');
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Sí, guardar' }).click();

    await expect(page.getByText('Límites guardados.')).toBeVisible();
    await expect(week).toHaveValue('4');
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect(page.getByText('Cambio deshecho. Vuelven los límites de antes.')).toBeVisible();
    await expect(week).toHaveValue('3');
    expect(api.requests.map((r) => `${r.method} ${r.path}`)).toEqual(
      expect.arrayContaining(['PATCH /settings', 'POST /settings/undo']),
    );
  });
});
