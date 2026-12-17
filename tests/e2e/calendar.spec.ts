import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from './a11y';
import { mockApi, shiftDay, student, teacher } from './mock-api';

// P1/P2 (T019, T020). Hoy es el miércoles 9 de diciembre de 2026 en todas estas pruebas.
const today = '2026-12-09';

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test('el alumnado ve su mes, semana y lista, accesibles en claro y oscuro', async ({
  page,
}, info) => {
  await mockApi(page, { signedIn: true, as: student, calendar: { today } });
  const mobile = info.project.name === 'movil-360';

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const view of ['mes', 'semana', 'lista'] as const) {
      await page.goto(`/calendario?vista=${view}`);
      await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();
      await expect(
        page.getByRole('button', { name: /^Examen Examen tema 3/ }).first(),
      ).toBeVisible();
      await expectAccessible(page);
      await noHorizontalOverflow(page);
    }
  }

  // En móvil, sin indicar vista, empieza por la lista.
  await page.goto('/calendario');
  await expect(
    page.getByRole('button', { name: mobile ? 'Lista' : 'Mes', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');

  // Detalle con teclado: se abre, se lee y Escape lo cierra devolviendo el foco.
  const exam = page.getByRole('button', { name: /^Examen Examen tema 3/ }).first();
  await exam.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Examen tema 3' });
  await expect(dialog).toContainText('miércoles, 9 de diciembre de 2026');
  await expect(dialog.getByRole('button', { name: 'Editar' })).toHaveCount(0);
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(exam).toBeFocused();
});

test('busca por título sin tildes, abre el resultado y no desborda en móvil', async ({ page }) => {
  await mockApi(page, { signedIn: true, as: student, calendar: { today } });
  await page.goto('/calendario?vista=lista&fecha=2027-02-01');

  await page.getByRole('searchbox', { name: 'Buscar por título' }).fill('practica');
  const results = page.getByRole('list', { name: 'Resultados de la búsqueda' });
  await expect(results.getByRole('button', { name: /Práctica de formularios/ })).toBeVisible();
  await expect(page.getByText('1 resultado.')).toBeVisible();
  await expectAccessible(page);
  await noHorizontalOverflow(page);

  await results.getByRole('button', { name: /Práctica de formularios/ }).click();
  await expect(page.getByRole('dialog', { name: 'Práctica de formularios' })).toBeVisible();
  await expect(page).toHaveURL(/fecha=2026-12-/);
});

test('el alumnado marca una entrega como hecha y se ve tachada', async ({ page }) => {
  await mockApi(page, { signedIn: true, as: student, calendar: { today } });
  await page.goto('/calendario?vista=lista');

  await page
    .getByRole('button', { name: /^Entrega Práctica de formularios/ })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar como hecha' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'marcada como hecha' })).toBeVisible();
  const done = page.getByRole('button', { name: /^Entrega Hecha Práctica de formularios/ }).first();
  await expect(done).toBeVisible();
  await expect(done.locator('.entry-card__title')).toHaveCSS(
    'text-decoration-line',
    'line-through',
  );
  await expectAccessible(page);
  await noHorizontalOverflow(page);
});

test('el profesorado publica un examen en sábado tras el aviso, lo edita y lo borra', async ({
  page,
}) => {
  const api = await mockApi(page, { signedIn: true, as: teacher, calendar: { today } });
  await page.goto('/calendario?vista=lista');

  await page.getByRole('button', { name: 'Nuevo' }).click();
  const form = page.getByRole('dialog', { name: 'Nueva entrada' });
  await form.getByLabel('Asignatura').selectOption({ label: 'Programación' });
  await form.getByLabel(/^Título/).fill('Recuperación tema 2');
  await form.getByLabel(/^Fecha/).fill('2026-12-12');
  await form.getByRole('button', { name: 'Publicar' }).click();

  const warning = form.getByRole('alert');
  await expect(warning).toContainText('El sábado, 12 de diciembre de 2026 es fin de semana.');
  await expectAccessible(page);
  await warning.getByRole('button', { name: 'Guardar igualmente' }).click();

  await expect(page.getByText('«Recuperación tema 2» publicado.')).toBeVisible();
  const posts = api.requests.filter((r) => r.method === 'POST' && r.path === '/entries');
  expect(posts.at(-1)?.body).toMatchObject({
    type: 'exam',
    date: '2026-12-12',
    confirmNonLective: true,
  });

  await page.getByRole('button', { name: /^Examen Recuperación tema 2/ }).click();
  await page
    .getByRole('dialog', { name: 'Recuperación tema 2' })
    .getByRole('button', { name: 'Editar' })
    .click();
  const edit = page.getByRole('dialog', { name: 'Editar «Recuperación tema 2»' });
  await edit.getByLabel(/^Título/).fill('Recuperación del tema 2');
  await edit.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('«Recuperación del tema 2» guardado.')).toBeVisible();

  await page.getByRole('button', { name: /^Examen Recuperación del tema 2/ }).click();
  await page
    .getByRole('dialog', { name: 'Recuperación del tema 2' })
    .getByRole('button', { name: 'Borrar' })
    .click();
  await page
    .getByRole('dialog', { name: '¿Borrar «Recuperación del tema 2»?' })
    .getByRole('button', { name: 'Borrar' })
    .click();
  await expect(page.getByText('«Recuperación del tema 2» borrado.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Examen Recuperación/ })).toHaveCount(0);
});

// P5 (T026): notas personales, también de varios días.
test('el alumnado apunta una nota personal de varios días y la ve en cada día', async ({
  page,
}) => {
  const api = await mockApi(page, { signedIn: true, as: student, calendar: { today } });
  await page.goto('/calendario?vista=semana');

  await page.getByRole('button', { name: 'Nuevo' }).click();
  const form = page.getByRole('dialog', { name: 'Nueva entrada' });
  await expect(form.getByRole('radio')).toHaveCount(0);
  await form.getByLabel(/^Título/).fill('Estudiar para el simulacro');
  await form.getByLabel(/^Fecha/).fill('2026-12-10');
  await form.getByLabel('Último día (si dura varios días)').fill('2026-12-11');
  await expectAccessible(page);
  await form.getByRole('button', { name: 'Guardar' }).click();

  await expect(page.getByText('«Estudiar para el simulacro» guardado.')).toBeVisible();
  const post = api.requests.filter((r) => r.method === 'POST' && r.path === '/entries').at(-1);
  expect(post?.body).toMatchObject({
    type: 'personal_note',
    date: '2026-12-10',
    endDate: '2026-12-11',
  });
  await expect(page.getByRole('button', { name: /^Nota personal Estudiar/ })).toHaveCount(2);
  await expectAccessible(page);
});

// P6 (T027): notas del grupo del delegado.
test('el delegado publica una nota del grupo solo para el profesorado', async ({ page }) => {
  const api = await mockApi(page, {
    signedIn: true,
    as: student,
    calendar: { today },
    studentRoles: ['student', 'delegate'],
  });
  await page.goto('/calendario?vista=lista');

  await page.getByRole('button', { name: 'Nuevo' }).click();
  const form = page.getByRole('dialog', { name: 'Nueva entrada' });
  await form.getByRole('radio', { name: 'Nota del grupo' }).check();
  await form.getByLabel(/^Título/).fill('Nos falta la aula 3');
  await form.getByRole('radio', { name: 'Solo el profesorado del curso' }).check();
  await expectAccessible(page);
  await form.getByRole('button', { name: /Publicar|Guardar/ }).click();

  await expect(page.getByText(/«Nos falta la aula 3» (publicado|guardado)\./)).toBeVisible();
  const post = api.requests.filter((r) => r.method === 'POST' && r.path === '/entries').at(-1);
  expect(post?.body).toMatchObject({ type: 'group_note', visibility: 'teachers' });
  await expect(page.getByRole('button', { name: /^Nota del grupo Nos falta/ })).toBeVisible();
});

test('entrega atrasada: marca de peligro con «Atrasada», accesible y sin desbordar', async ({
  page,
}) => {
  await mockApi(page, { signedIn: true, as: student, calendar: { today, overdue: true } });
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const view of ['mes', 'lista'] as const) {
      await page.goto(`/calendario?vista=${view}&fecha=${shiftDay(today, -4)}`);
      const overdue = page.getByRole('button', { name: /^Entrega Atrasada Memoria del proyecto/ });
      await expect(overdue).toBeVisible();
      await expect(overdue.getByTitle('Atrasada')).toBeVisible();
      // La hecha no se marca.
      await expect(
        page.getByRole('button', { name: /^Entrega Hecha Ejercicios de bucles/ }),
      ).toBeVisible();
      await expectAccessible(page);
      await noHorizontalOverflow(page);
    }
  }
});

test('el profesorado elige varias asignaturas a la vez, accesible y sin desbordar', async ({
  page,
}) => {
  await mockApi(page, { signedIn: true, as: teacher, calendar: { today } });
  // Tres asignaturas en el curso: dos suyas y una de otra persona (datos inventados).
  const subjects = [
    { id: '665f0000000000000000b001', name: 'Programación', teacherIds: [teacher.id] },
    {
      id: '665f0000000000000000b002',
      name: 'Bases de datos',
      teacherIds: ['665f0000000000000000a999'],
    },
    { id: '665f0000000000000000b003', name: 'Sostenibilidad', teacherIds: [teacher.id] },
  ].map((s) => ({ ...s, academicYear: '2026-2027', courseIds: ['665f0000000000000000c001'] }));
  await page.route('**/api/v1/subjects?*', (route) => {
    const teacherId = new URL(route.request().url()).searchParams.get('teacherId');
    return route.fulfill({
      json: {
        items: subjects.filter((s) => !teacherId || s.teacherIds.includes(teacherId)),
        nextCursor: null,
      },
    });
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/calendario?vista=lista');
    const button = page.getByRole('button', { name: /^Asignatura / });
    // Con un solo curso, de entrada «Mis asignaturas».
    await expect(page.getByRole('button', { name: 'Asignatura Mis asignaturas' })).toBeVisible();
    await button.click();
    await page.getByRole('button', { name: 'Todas las asignaturas' }).click();
    await expect(
      page.getByRole('button', { name: 'Asignatura Todas las asignaturas' }),
    ).toBeVisible();
    // click y no check: la casilla sigue a la dirección, que cambia justo después.
    await page.getByRole('checkbox', { name: 'Programación' }).click();
    await expect(page.getByRole('checkbox', { name: 'Programación' })).toBeChecked();
    await page.getByRole('checkbox', { name: 'Bases de datos' }).click();
    await expect(page.getByRole('checkbox', { name: 'Bases de datos' })).toBeChecked();
    await expect(page.getByRole('button', { name: 'Asignatura 2 asignaturas' })).toBeVisible();
    // En el orden de la lista (alfabético), no en el de los clics.
    await expect(page).toHaveURL(
      /asignatura=665f0000000000000000b002(%2C|,)665f0000000000000000b001/,
    );
    await expectAccessible(page);
    await noHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }
});
