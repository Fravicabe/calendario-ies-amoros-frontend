import type { MyCourse } from '../../src/api/client';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { fakeEntries, mockCalendarApi, OTHER_SUBJECT, SUBJECT, TODAY } from '../mocks/calendar-api';
import { fakeCourse, fakeStudent, fakeTeacher } from '../mocks/data';

/** El título del periodo (mes o semana), dentro de la navegación del calendario. */
const periodHeading = () =>
  within(screen.getByRole('navigation', { name: 'Cambiar de fechas' })).getByRole('heading', {
    level: 2,
  });

const teacherCourse = { ...fakeCourse, roles: ['teacher', 'tutor'] as MyCourse['roles'] };

beforeEach(() => {
  // Solo se finge la fecha: los temporizadores siguen siendo reales para user-event.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('calendario del alumnado', () => {
  it('muestra el mes con hoy, los festivos y cada entrada con su tipo y asignatura', async () => {
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/calendario');

    await screen.findByRole('heading', { level: 1, name: 'Calendario' });
    expect(periodHeading()).toHaveTextContent('diciembre de 2026');
    const table = await screen.findByRole('table', { name: 'Calendario de diciembre de 2026' });
    const today = within(table).getByText('miércoles, 9 de diciembre de 2026').closest('td');
    expect(today).toHaveAttribute('aria-current', 'date');
    expect(
      within(today as HTMLElement).getByRole('button', {
        name: 'Examen Examen tema 3 · Programación',
      }),
    ).toBeInTheDocument();
    // Un evento de dos días sale en los dos.
    expect(within(table).getAllByRole('button', { name: /Charla de ciberseguridad/ })).toHaveLength(
      2,
    );
    expect(within(table).getAllByText('Vacaciones de Navidad').length).toBeGreaterThan(1);
    await expectNoA11yViolations(container);
  });

  it('lleva una leyenda con la forma de cada tipo y el color de cada asignatura', async () => {
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/calendario');

    const legend = await screen.findByRole('region', { name: 'Leyenda' });
    expect(
      within(within(legend).getByRole('list', { name: 'Tipos de entrada' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Examen', 'Entrega', 'Evento']);
    const subjects = within(legend).getByRole('list', { name: 'Asignaturas' });
    expect(within(subjects).getByText(SUBJECT.name)).toBeInTheDocument();
    // El color de la asignatura (decorativo) es el mismo en la leyenda y en la entrada.
    expect(subjects.querySelector('.subject-dot--0')).not.toBeNull();
    const exam = await screen.findByRole('button', { name: 'Examen Examen tema 3 · Programación' });
    expect(exam.querySelector('.subject-dot--0')).toHaveAttribute('aria-hidden', 'true');
    await expectNoA11yViolations(container);
  });

  it('apunta una nota personal, que no va en ningún curso (P5)', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: 'Nuevo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva entrada' });
    // Solo puede apuntar notas personales: ni tipo ni curso que elegir.
    expect(within(dialog).queryByRole('radio')).toBeNull();
    expect(within(dialog).queryByRole('combobox')).toBeNull();
    expect(within(dialog).getByText(/Solo la ves tú/)).toBeInTheDocument();
    await expectNoA11yViolations(container);

    await user.type(within(dialog).getByLabelText(/^Título/), 'Repasar el tema 3');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await screen.findByText('«Repasar el tema 3» guardado.');
    expect(api.requests.find((r) => r.method === 'POST')?.body).toEqual({
      type: 'personal_note',
      title: 'Repasar el tema 3',
      date: TODAY,
    });
    await user.click(await screen.findByRole('button', { name: /^Nota personal Repasar/ }));
    const detail = await screen.findByRole('dialog', { name: 'Repasar el tema 3' });
    expect(within(detail).getByText('Solo la ves tú.')).toBeInTheDocument();
    await user.click(within(detail).getByRole('button', { name: 'Borrar' }));
    expect(await screen.findByText('Desaparecerá de tu calendario.')).toBeInTheDocument();
  });

  it('no deja apuntar una nota de 2000 años ni lejos del curso actual', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: 'Nuevo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva entrada' });
    const date = within(dialog).getByLabelText(/^Fecha/);
    const endDate = within(dialog).getByLabelText(/^Último día/);
    // El selector ya no ofrece días fuera de rango.
    expect(date).toHaveAttribute('min', '2025-09-01');
    expect(date).toHaveAttribute('max', '2028-08-31');
    expect(endDate).toHaveAttribute('max', '2027-03-10');

    await user.type(within(dialog).getByLabelText(/^Título/), 'Para siempre');
    await user.type(endDate, '4026-12-09');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(
      await within(dialog).findByText('Como mucho 92 días: elige un último día más cercano.'),
    ).toBeInTheDocument();

    await user.clear(endDate);
    await user.clear(date);
    await user.type(date, '3026-12-09');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(
      await within(dialog).findByText('Elige una fecha entre el curso pasado y el que viene.'),
    ).toBeInTheDocument();
    expect(api.requests.some((r) => r.method === 'POST')).toBe(false);
  });

  it('«Próximos 7 días» resume lo que viene, por orden y con enlace a su semana', async () => {
    const api = mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario');

    const panel = await screen.findByRole('region', { name: 'Próximos 7 días' });
    const items = await within(panel).findAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      'Hoy · 09:30ExamenExamen tema 3Programación',
      'MañanaEntregaPráctica de formulariosProgramación',
      'MañanaEventoCharla de ciberseguridad',
    ]);
    expect(within(panel).getByRole('link', { name: 'Examen tema 3' })).toHaveAttribute(
      'href',
      '/calendario?vista=semana&fecha=2026-12-09',
    );
    expect(api.requests.some((r) => r.query === '?from=2026-12-09&to=2026-12-15')).toBe(true);
  });

  it('abre el detalle de una entrada, sin editar ni historial', async () => {
    const user = userEvent.setup();
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario');

    await user.click(await screen.findByRole('button', { name: /^Examen Examen tema 3/ }));
    const dialog = screen.getByRole('dialog', { name: 'Examen tema 3' });
    expect(dialog).toHaveTextContent('miércoles, 9 de diciembre de 2026');
    expect(dialog).toHaveTextContent('09:30');
    expect(dialog).toHaveTextContent('Programación');
    expect(dialog).toHaveTextContent('Entra todo el tema 3.');
    expect(within(dialog).queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /historial/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cambia de vista y de semana, y lo guarda en la dirección', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    const { router } = renderApp('/calendario');
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: 'Semana' }));
    expect(screen.getByRole('button', { name: 'Semana' })).toHaveAttribute('aria-pressed', 'true');
    expect(router.state.location.search).toBe('?vista=semana');
    expect(periodHeading()).toHaveTextContent('Semana del 7–13 dic 2026');
    expect(
      await screen.findByRole('heading', { level: 3, name: /^miércoles, 9 de diciembre Hoy/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: /sábado, 12 de diciembre Sin clase/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Examen Examen tema 3 Programación · a las 09:30/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Semana siguiente' }));
    expect(router.state.location.search).toBe('?vista=semana&fecha=2026-12-14');
    expect(await screen.findAllByText('Nada este día')).toHaveLength(7);
    expect(api.requests.at(-1)?.query).toBe('?from=2026-12-14&to=2026-12-20');

    await user.click(screen.getByRole('button', { name: 'Hoy' }));
    expect(router.state.location.search).toBe('?vista=semana');
  });

  it('la lista solo enseña los días con algo y filtra por tipo', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario?vista=lista');

    expect(await screen.findAllByRole('heading', { level: 3 })).toHaveLength(3);
    await user.selectOptions(screen.getByLabelText('Qué mostrar'), 'Exámenes');
    await waitFor(() => {
      expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1);
    });
    expect(api.requests.at(-1)?.query).toBe('?from=2026-12-01&to=2026-12-31&type=exam');

    await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(await screen.findByText('No hay nada en enero de 2027.')).toBeInTheDocument();
  });

  it('sin cursos, explica que aún no hay nada', async () => {
    signInAs(fakeStudent, []);
    renderApp('/calendario');
    expect(await screen.findByText(/Aún no estás en ningún curso/)).toBeInTheDocument();
  });
});

describe('calendario del profesorado', () => {
  async function openNew(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Nuevo' }));
    return screen.getByRole('dialog', { name: 'Nueva entrada' });
  }

  it('publica un examen: comprueba los campos y solo ofrece sus asignaturas', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [teacherCourse]);
    const { container } = renderApp('/calendario');
    const dialog = await openNew(user);

    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));
    expect(within(dialog).getByLabelText(/^Título/)).toHaveAccessibleDescription(
      /Escribe un título\./,
    );
    expect(within(dialog).getByLabelText('Asignatura')).toHaveAccessibleDescription(
      'Elige la asignatura.',
    );
    const subject = within(dialog).getByLabelText('Asignatura');
    expect(
      within(subject)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Elige una asignatura', 'Programación']);
    await expectNoA11yViolations(container);

    await user.selectOptions(subject, 'Programación');
    await user.type(within(dialog).getByLabelText(/^Título/), 'Examen tema 4');
    await user.clear(within(dialog).getByLabelText(/^Fecha/));
    await user.type(within(dialog).getByLabelText(/^Fecha/), '2026-12-15');
    await user.type(within(dialog).getByLabelText('Hora (opcional)'), '10:00');
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));

    await screen.findByText('«Examen tema 4» publicado.');
    expect(api.requests.find((r) => r.method === 'POST')?.body).toEqual({
      type: 'exam',
      title: 'Examen tema 4',
      date: '2026-12-15',
      courseId: fakeCourse.id,
      subjectId: '665f0000000000000000b001',
      time: '10:00',
    });
    expect(
      await screen.findByRole('button', { name: /^Examen Examen tema 4/ }),
    ).toBeInTheDocument();
  });

  it('añade un enlace https a Aules y se abre en otra pestaña desde el detalle', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [teacherCourse]);
    renderApp('/calendario?vista=lista');
    const dialog = await openNew(user);

    await user.selectOptions(within(dialog).getByLabelText('Asignatura'), 'Programación');
    await user.type(within(dialog).getByLabelText(/^Título/), 'Práctica 5');
    await user.clear(within(dialog).getByLabelText(/^Fecha/));
    await user.type(within(dialog).getByLabelText(/^Fecha/), '2026-12-15');
    const link = within(dialog).getByLabelText('Enlace (opcional)');
    await user.type(link, 'javascript:alert(1)');
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));
    expect(link).toHaveAccessibleDescription(/Escribe un enlace que empiece por https/);
    expect(api.requests.some((r) => r.method === 'POST')).toBe(false);

    await user.clear(link);
    await user.type(link, 'https://aules.edu.gva.es/fp/mod/assign/view.php?id=123');
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));
    await screen.findByText('«Práctica 5» publicado.');
    expect(api.requests.find((r) => r.method === 'POST')?.body).toMatchObject({
      link: 'https://aules.edu.gva.es/fp/mod/assign/view.php?id=123',
    });

    await user.click(await screen.findByRole('button', { name: /^Examen Práctica 5/ }));
    const detail = await screen.findByRole('dialog', { name: 'Práctica 5' });
    const anchor = within(detail).getByRole('link', {
      name: 'aules.edu.gva.es (se abre en otra pestaña)',
    });
    expect(anchor).toHaveAttribute(
      'href',
      'https://aules.edu.gva.es/fp/mod/assign/view.php?id=123',
    );
    expect(anchor).toHaveAttribute('target', '_blank');
    expect(anchor).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('avisa de un día sin clase y de la sobrecarga, y deja guardar igualmente', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [teacherCourse]);
    renderApp('/calendario');
    const dialog = await openNew(user);

    await user.selectOptions(within(dialog).getByLabelText('Asignatura'), 'Programación');
    await user.type(within(dialog).getByLabelText(/^Título/), 'Recuperación');
    await user.clear(within(dialog).getByLabelText(/^Fecha/));
    await user.type(within(dialog).getByLabelText(/^Fecha/), '2026-12-12');
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('El sábado, 12 de diciembre de 2026 es fin de semana.');
    // Elegir otra fecha devuelve el foco a la fecha.
    await user.click(within(alert).getByRole('button', { name: 'Elegir otra fecha' }));
    expect(within(dialog).getByLabelText(/^Fecha/)).toHaveFocus();

    await user.clear(within(dialog).getByLabelText(/^Fecha/));
    await user.type(within(dialog).getByLabelText(/^Fecha/), TODAY);
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));
    const overload = await within(dialog).findByRole('alert');
    expect(overload).toHaveTextContent('Ese día el curso tendría 2 exámenes y el límite es 1.');
    await user.click(within(overload).getByRole('button', { name: 'Guardar igualmente' }));

    await screen.findByText('«Recuperación» publicado.');
    const posts = api.requests.filter((r) => r.method === 'POST');
    expect(posts.at(-1)?.body).toMatchObject({ date: TODAY, confirmOverload: true });
    expect(posts.at(-1)?.body).not.toHaveProperty('confirmNonLective');
  });

  it('edita la fecha de un examen, ve el historial y lo borra', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [teacherCourse]);
    renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: /^Examen Examen tema 3/ }));
    let dialog = screen.getByRole('dialog', { name: 'Examen tema 3' });
    await user.click(within(dialog).getByRole('button', { name: 'Ver historial de cambios' }));
    expect(await within(dialog).findByText('Profesor de Prueba lo cambió')).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Fecha: 2026-12-02 → 2026-12-09');
    // El tipo sale con su nombre, no con el valor interno.
    expect(dialog).toHaveTextContent('Tipo: Entrega → Examen');

    await user.click(within(dialog).getByRole('button', { name: 'Editar' }));
    dialog = screen.getByRole('dialog', { name: 'Editar «Examen tema 3»' });
    // Se puede corregir el tipo; sin cambiarlo, no se envía.
    expect(
      within(within(dialog).getByRole('group', { name: 'Tipo' }))
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['Examen', 'Entrega', 'Evento']);
    expect(within(dialog).getByRole('radio', { name: 'Examen' })).toBeChecked();
    await user.clear(within(dialog).getByLabelText(/^Fecha/));
    await user.type(within(dialog).getByLabelText(/^Fecha/), '2026-12-16');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await screen.findByText('«Examen tema 3» guardado.');
    expect(api.requests.find((r) => r.method === 'PATCH')?.body).toEqual({
      title: 'Examen tema 3',
      date: '2026-12-16',
      endDate: null,
      time: '09:30',
      description: 'Entra todo el tema 3.',
      link: null,
    });

    await user.click(await screen.findByRole('button', { name: /^Examen Examen tema 3/ }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Examen tema 3' })).getByRole('button', {
        name: 'Borrar',
      }),
    );
    const confirm = screen.getByRole('dialog', { name: '¿Borrar «Examen tema 3»?' });
    await user.click(within(confirm).getByRole('button', { name: 'Borrar' }));
    await screen.findByText('«Examen tema 3» borrado.');
    expect(api.requests.some((r) => r.method === 'DELETE')).toBe(true);
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /^Examen Examen tema 3/ }),
      ).not.toBeInTheDocument();
    });
  });
});

describe('corregir el tipo al editar', () => {
  it('el profesor convierte un examen en entrega sin borrarlo', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [teacherCourse]);
    const { container } = renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: /^Examen Examen tema 3/ }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Examen tema 3' })).getByRole('button', {
        name: 'Editar',
      }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Editar «Examen tema 3»' });
    await expectNoA11yViolations(container);
    await user.click(within(dialog).getByRole('radio', { name: 'Entrega' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await screen.findByText('«Examen tema 3» guardado.');
    expect(api.requests.find((r) => r.method === 'PATCH')?.body).toMatchObject({
      type: 'assignment',
      title: 'Examen tema 3',
    });
    expect(
      await screen.findByRole('button', { name: /^Entrega Examen tema 3/ }),
    ).toBeInTheDocument();
  });

  it('quien no puede crear eventos solo cambia entre examen y entrega', async () => {
    const user = userEvent.setup();
    mockCalendarApi({ canEdit: true });
    // La delegada con permiso en la asignatura.
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: /^Examen Examen tema 3/ }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Examen tema 3' })).getByRole('button', {
        name: 'Editar',
      }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Editar «Examen tema 3»' });
    expect(
      within(within(dialog).getByRole('group', { name: 'Tipo' }))
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['Examen', 'Entrega']);
  });
});

describe('calendario de la jefatura de estudios (P9)', () => {
  const head = { ...fakeTeacher, headOfStudies: true };

  it('ve todos los cursos, filtra por asignatura y publica en cualquiera', async () => {
    const { requests } = mockCalendarApi();
    // No imparte en ningún curso: todo le viene del permiso de jefatura.
    signInAs(head, []);
    const user = userEvent.setup();
    renderApp('/calendario?vista=lista');

    const course = await screen.findByRole('combobox', { name: 'Curso' });
    await waitFor(() => {
      expect(
        within(course)
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual(['Todos los cursos', '1º DAW', '1º SMR']);
    });
    expect(screen.queryByText(/no estás en ningún curso/i)).not.toBeInTheDocument();

    await user.selectOptions(course, '1º DAW');
    await waitFor(() => {
      expect(requests.at(-1)?.query).toContain(`courseId=${fakeCourse.id}`);
    });
    // Todas las asignaturas del curso, también las que no imparte.
    const panel = await openSubjects(user);
    expect(subjectNames(panel)).toEqual(['Bases de datos', 'Programación']);

    await user.click(screen.getByRole('button', { name: 'Nuevo' }));
    const dialog = await screen.findByRole('dialog');
    const formCourse = within(dialog).getByRole('combobox', { name: 'Curso' });
    expect(within(formCourse).getByRole('option', { name: '1º SMR' })).toBeInTheDocument();
  });
});

/** Abre el filtro de asignaturas de un curso y devuelve su panel. */
async function openSubjects(user: ReturnType<typeof userEvent.setup>) {
  const button = await screen.findByRole('button', { name: /^Asignatura / });
  if (button.getAttribute('aria-expanded') !== 'true') await user.click(button);
  const panel = document.getElementById(button.getAttribute('aria-controls') ?? '');
  if (!panel) throw new Error('Falta el panel de asignaturas');
  return within(panel);
}

type Panel = Awaited<ReturnType<typeof openSubjects>>;

const subjectNames = (panel: Panel) =>
  panel.getAllByRole('checkbox').map((box) => box.closest('label')?.textContent);

/** Solo el calendario: «Próximos 7 días» repite las entradas. */
const inBody = { selector: '.calendar-body *' };

describe('filtro «Mis asignaturas» del profesorado', () => {
  const smrCourse = {
    ...teacherCourse,
    id: '665f0000000000000000c002',
    name: '1º SMR',
  };
  // Un examen de otra asignatura del curso, que imparte otra persona.
  const otherExam = {
    ...fakeEntries(false)[0],
    id: '665f00000000000000e00050',
    title: 'Examen de consultas',
    subjectId: OTHER_SUBJECT.id,
  } as ReturnType<typeof fakeEntries>[number];

  it('en todos sus cursos ve de entrada solo sus asignaturas, y puede verlas todas', async () => {
    mockCalendarApi({ extra: [otherExam] });
    signInAs(fakeTeacher, [teacherCourse, smrCourse]);
    const user = userEvent.setup();
    renderApp('/calendario?vista=lista');

    const subject = await screen.findByRole('combobox', { name: 'Asignatura' });
    expect(subject).toHaveValue('mias');
    expect(
      within(subject)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Mis asignaturas', 'Todas las asignaturas']);
    expect(await screen.findByText('Examen tema 3', inBody)).toBeInTheDocument();
    // Lo que no es de ninguna asignatura (el evento) se sigue viendo.
    expect(screen.getAllByText('Charla de ciberseguridad', inBody).length).toBeGreaterThan(0);
    expect(screen.queryByText('Examen de consultas', inBody)).not.toBeInTheDocument();

    await user.selectOptions(subject, 'Todas las asignaturas');
    expect(await screen.findByText('Examen de consultas', inBody)).toBeInTheDocument();
  });

  it('en un curso ve de entrada la carga entera y puede quedarse con las suyas', async () => {
    mockCalendarApi({ extra: [otherExam] });
    signInAs(fakeTeacher, [teacherCourse, smrCourse]);
    const user = userEvent.setup();
    renderApp(`/calendario?vista=lista&curso=${fakeCourse.id}`);

    expect(await screen.findByText('Examen de consultas', inBody)).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Asignatura Todas las asignaturas' }),
    ).toBeInTheDocument();
    const panel = await openSubjects(user);
    expect(panel.getByRole('button', { name: 'Todas las asignaturas' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(panel.getByRole('button', { name: 'Mis asignaturas' }));
    expect(panel.getByRole('checkbox', { name: 'Programación' })).toBeChecked();
    expect(panel.getByRole('checkbox', { name: 'Bases de datos' })).not.toBeChecked();
    await waitFor(() => {
      expect(screen.queryByText('Examen de consultas', inBody)).not.toBeInTheDocument();
    });
    expect(screen.getByText('Examen tema 3', inBody)).toBeInTheDocument();
    // La leyenda tampoco nombra las asignaturas que no se ven.
    const legend = screen.getByRole('list', { name: 'Asignaturas' });
    expect(within(legend).queryByText(OTHER_SUBJECT.name)).not.toBeInTheDocument();
  });

  it('marca varias asignaturas a la vez y lo guarda en la dirección', async () => {
    const third = { id: '665f0000000000000000b003', name: 'Sostenibilidad' };
    const thirdExam = {
      ...otherExam,
      id: '665f00000000000000e00051',
      title: 'Examen ODS',
      subjectId: third.id,
    };
    mockCalendarApi({ extra: [otherExam, thirdExam], subjects: [third] });
    signInAs(fakeTeacher, [teacherCourse, smrCourse]);
    const user = userEvent.setup();
    renderApp(`/calendario?vista=lista&curso=${fakeCourse.id}`);

    const panel = await openSubjects(user);
    await waitFor(() => {
      expect(subjectNames(panel)).toEqual(['Bases de datos', 'Programación', 'Sostenibilidad']);
    });
    await expectNoA11yViolations(document.body);
    // Con «Todas» no hay ninguna marcada: marcar una deja solo esa.
    await user.click(panel.getByRole('checkbox', { name: 'Programación' }));
    await user.click(panel.getByRole('checkbox', { name: 'Sostenibilidad' }));
    expect(screen.getByRole('button', { name: 'Asignatura 2 asignaturas' })).toBeInTheDocument();
    expect(screen.getByText('Examen tema 3', inBody)).toBeInTheDocument();
    expect(screen.getByText('Examen ODS', inBody)).toBeInTheDocument();
    expect(screen.queryByText('Examen de consultas', inBody)).not.toBeInTheDocument();

    // Desmarcar la última vuelve a «Todas».
    await user.click(panel.getByRole('checkbox', { name: 'Programación' }));
    await user.click(panel.getByRole('checkbox', { name: 'Sostenibilidad' }));
    expect(
      screen.getByRole('button', { name: 'Asignatura Todas las asignaturas' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Examen de consultas', inBody)).toBeInTheDocument();

    // Escape cierra el panel y devuelve el foco al botón.
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: /^Asignatura / })).toHaveFocus();
  });

  it('abre la dirección con varias asignaturas ya elegidas', async () => {
    mockCalendarApi({ extra: [otherExam] });
    signInAs(fakeTeacher, [teacherCourse, smrCourse]);
    renderApp(
      `/calendario?vista=lista&curso=${fakeCourse.id}&asignatura=${OTHER_SUBJECT.id},665f0000000000000000bfff`,
    );
    // Un id que no es del curso se ignora.
    expect(
      await screen.findByRole('button', { name: `Asignatura ${OTHER_SUBJECT.name}` }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Examen de consultas', inBody)).toBeInTheDocument();
    expect(screen.queryByText('Examen tema 3', inBody)).not.toBeInTheDocument();
  });
});

describe('filtro por asignatura del alumnado', () => {
  it('elige una asignatura de su curso', async () => {
    mockCalendarApi({
      extra: [
        {
          ...fakeEntries(false)[0],
          id: '665f00000000000000e00052',
          title: 'Examen de consultas',
          subjectId: OTHER_SUBJECT.id,
        } as ReturnType<typeof fakeEntries>[number],
      ],
    });
    signInAs(fakeStudent, [fakeCourse]);
    const user = userEvent.setup();
    renderApp('/calendario?vista=lista');

    const panel = await openSubjects(user);
    await waitFor(() => {
      expect(subjectNames(panel)).toEqual(['Bases de datos', 'Programación']);
    });
    // No imparte nada: sin atajo «Mis asignaturas».
    expect(panel.queryByRole('button', { name: 'Mis asignaturas' })).not.toBeInTheDocument();
    await user.click(panel.getByRole('checkbox', { name: 'Programación' }));
    await waitFor(() => {
      expect(screen.queryByText('Examen de consultas', inBody)).not.toBeInTheDocument();
    });
    expect(screen.getByText('Examen tema 3', inBody)).toBeInTheDocument();
  });
});

describe('varios cursos a la vez', () => {
  const head = { ...fakeTeacher, headOfStudies: true };
  const smr = '665f0000000000000000c002';

  it('cada entrada dice su curso con una etiqueta y la leyenda oculta o muestra cursos', async () => {
    mockCalendarApi({
      // El mismo examen, pero de 1º SMR.
      extra: fakeEntries(false)
        .slice(0, 1)
        .map((entry) => ({
          ...entry,
          id: '665f00000000000000e00099',
          courseId: smr,
          title: 'Examen de redes',
        })),
    });
    signInAs(head, []);
    const user = userEvent.setup();
    const { container } = renderApp('/calendario?vista=semana');

    // El nombre accesible empieza por el curso; la etiqueta corta solo se ve.
    const dawExam = await screen.findByRole('button', { name: /^1º DAW: Examen Examen tema 3/ });
    expect(within(dawExam).getByText('1DAW')).toHaveAttribute('aria-hidden', 'true');
    expect(
      screen.getByRole('button', { name: /^1º SMR: Examen Examen de redes/ }),
    ).toBeInTheDocument();
    // Los colores de asignatura se repiten entre cursos: con varios cursos no se usan.
    expect(container.querySelector('.calendar-body .subject-dot')).toBeNull();
    // También en «Próximos 7 días».
    const upcoming = screen.getByRole('region', { name: 'Próximos 7 días' });
    expect(within(upcoming).getAllByText('1º SMR').length).toBeGreaterThan(0);

    const legend = screen.getByRole('list', { name: /^Cursos/ });
    const smrToggle = within(legend).getByRole('button', { name: '1º SMR' });
    expect(smrToggle).toHaveAttribute('aria-pressed', 'true');
    await user.click(smrToggle);
    expect(smrToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: /Examen de redes/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^1º DAW: Examen Examen tema 3/ })).toBeVisible();
    await expectNoA11yViolations(container);

    await user.click(smrToggle);
    expect(await screen.findByRole('button', { name: /Examen de redes/ })).toBeInTheDocument();
  });

  it('con un solo curso elegido no hay etiquetas y vuelve el color de la asignatura', async () => {
    mockCalendarApi();
    signInAs(head, []);
    const user = userEvent.setup();
    const { container } = renderApp('/calendario?vista=mes');
    await screen.findByRole('button', { name: /^1º DAW: Examen Examen tema 3/ });
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Curso' }), '1º DAW');
    expect(
      await screen.findByRole('button', { name: /^Examen Examen tema 3/ }),
    ).toBeInTheDocument();
    expect(container.querySelector('.course-tag')).toBeNull();
    expect(container.querySelector('.month .subject-dot')).not.toBeNull();
  });

  it('el alumnado, con su único curso, no ve etiquetas de curso', async () => {
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/calendario?vista=lista');
    await screen.findByRole('button', { name: /^Examen Examen tema 3/ });
    expect(container.querySelector('.course-tag')).toBeNull();
    expect(screen.queryByRole('list', { name: /^Cursos/ })).toBeNull();
  });
});

describe('delegado con permiso para publicar (P6)', () => {
  it('pone exámenes y entregas de las asignaturas del curso, nunca eventos', async () => {
    const { requests } = mockCalendarApi();
    signInAs(fakeStudent, [
      {
        ...fakeCourse,
        roles: ['student', 'delegate'],
        delegatesCanPublish: true,
        delegateSubjects: [SUBJECT],
      },
    ]);
    const user = userEvent.setup();
    renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: 'Nuevo' }));
    const dialog = await screen.findByRole('dialog');
    const types = within(within(dialog).getByRole('group', { name: 'Tipo' }))
      .getAllByRole('radio')
      .map((r) => r.closest('label')?.textContent);
    expect(types).toEqual(['Examen', 'Entrega', 'Nota del grupo', 'Nota personal']);
    const subject = within(dialog).getByRole('combobox', { name: 'Asignatura' });
    expect(
      within(subject)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Elige una asignatura', 'Programación']);
    // El alumnado no pide la lista de asignaturas: las del permiso vienen con la sesión.
    expect(requests.some((r) => r.path === '/subjects')).toBe(false);
  });
});

describe('notas del grupo (P6)', () => {
  it('el delegado sin permiso escribe notas del grupo «solo profesorado»', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi();
    signInAs(fakeStudent, [{ ...fakeCourse, roles: ['student', 'delegate'] }]);
    const { container } = renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: 'Nuevo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva entrada' });
    const types = within(dialog).getByRole('group', { name: 'Tipo' });
    expect(
      within(types)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['Nota del grupo', 'Nota personal']);
    // Sin asignatura: las notas del grupo son del curso entero.
    expect(within(dialog).queryByRole('combobox')).toBeNull();
    await user.click(within(dialog).getByRole('radio', { name: 'Solo el profesorado del curso' }));
    await expectNoA11yViolations(container);
    await user.type(within(dialog).getByLabelText(/^Título/), 'Falta la 2.ª semana');
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));

    await screen.findByText('«Falta la 2.ª semana» publicado.');
    expect(api.requests.find((r) => r.method === 'POST')?.body).toEqual({
      type: 'group_note',
      title: 'Falta la 2.ª semana',
      date: TODAY,
      courseId: fakeCourse.id,
      visibility: 'teachers',
    });
  });

  it('el profesorado oculta una nota inadecuada y la vuelve a mostrar', async () => {
    const user = userEvent.setup();
    const note = {
      id: '665f00000000000000e00009',
      type: 'group_note',
      title: 'Nota del grupo',
      date: TODAY,
      endDate: TODAY,
      courseId: fakeCourse.id,
      authorId: fakeStudent.id,
      visibility: 'course',
      hidden: false,
      canEdit: false,
      canHide: true,
      done: false,
    } as const;
    const api = mockCalendarApi({ extra: [note] });
    signInAs(fakeTeacher, [teacherCourse]);
    renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: /^Nota del grupo Nota del grupo/ }));
    let detail = await screen.findByRole('dialog', { name: 'Nota del grupo' });
    expect(within(detail).queryByRole('button', { name: 'Editar' })).toBeNull();
    await user.click(within(detail).getByRole('button', { name: 'Ocultar al alumnado' }));
    await screen.findByText('«Nota del grupo» ya no lo ve el alumnado.');
    expect(api.requests.find((r) => r.method === 'PATCH')?.body).toEqual({ hidden: true });

    await user.click(await screen.findByRole('button', { name: /^Nota del grupo Nota del grupo/ }));
    detail = await screen.findByRole('dialog', { name: 'Nota del grupo' });
    expect(within(detail).getByText('Oculta para el alumnado.')).toBeInTheDocument();
    await user.click(within(detail).getByRole('button', { name: 'Volver a mostrar' }));
    await screen.findByText('«Nota del grupo» vuelve a verse en el curso.');
  });
});
