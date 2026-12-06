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

test.describe('P7 · profesorado, asignaturas y archivar', () => {
  test('da de alta a un profesor y, sin correo, muestra el enlace para copiarlo', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await mockApi(page, { signedIn: true, as: admin });
    await page.goto('/admin/profesorado');
    await expect(
      page.getByRole('heading', { level: 2, name: 'Marta Tutora Prueba' }),
    ).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('link', { name: 'Dar de alta a un profesor' }).click();
    await page.getByLabel(/^Nombre y apellidos/).fill('Luisa Nueva Prueba');
    await page.getByLabel(/^Correo del centro/).fill('luisa.nueva@edu.gva.es');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Dar de alta y enviar la invitación' }).click();

    await expect(page.getByText(/No se pudo enviar el correo a Luisa Nueva Prueba/)).toBeVisible();
    await page.getByRole('button', { name: 'Copiar el enlace' }).click();
    await expect(page.getByText('Enlace copiado.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'https://calendario.example.test/activar#enlace-inventado-e2e',
    );
    await expectAccessible(page);
  });

  test('las asignaturas se pueden revisar y añadir', async ({ page }) => {
    await mockApi(page, { signedIn: true, as: admin });
    await page.goto('/admin/asignaturas');
    await expect(page.getByText(/Todavía no hay asignaturas/)).toBeVisible();
    await page.getByRole('link', { name: 'Añadir una asignatura' }).click();
    await expect(page.getByRole('checkbox', { name: 'Marta Tutora Prueba' })).toBeVisible();
    await expectAccessible(page);
  });

  test('archiva un curso con confirmación y lo recupera con "Deshacer"', async ({ page }) => {
    await mockApi(page, { signedIn: true, as: admin });
    await page.goto('/admin/cursos/nuevo');
    await page.getByLabel(/^Nombre del curso/).fill('2º DAW');
    await page.getByLabel(/^Ciclo/).fill('DAW');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Crear el curso' }).click();

    await page.getByRole('link', { name: 'Cambiar 2º DAW' }).click();
    await page.getByRole('button', { name: 'Archivar el curso' }).click();
    const dialog = page.getByRole('dialog', { name: '¿Archivar 2º DAW?' });
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Sí, archivar' }).click();

    await expect(page.getByText('Curso «2º DAW» archivado.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: '2º DAW' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect(page.getByText('Curso «2º DAW» recuperado.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: '2º DAW' })).toBeVisible();
  });
});
