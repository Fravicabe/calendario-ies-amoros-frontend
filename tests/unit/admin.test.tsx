import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { Schemas } from '../../src/api/client';
import { academicYearOf, shiftAcademicYear } from '../../src/features/admin/academic-year';
import { expectNoA11yViolations } from '../helpers/axe';
import { advanceUntil } from '../helpers/timers';
import { renderApp, signInAs } from '../helpers/render-app';
import { fakeTeachers, mockAdminApi } from '../mocks/admin-api';
import { fakeAdmin } from '../mocks/data';
import { server } from '../mocks/server';

const YEAR = academicYearOf(new Date());

const course = (name: string, changes: Partial<Schemas['Course']> = {}): Schemas['Course'] => ({
  id: `665f0000000000000000c${name.length.toString().padStart(3, '0')}`,
  name,
  cycle: 'DAW',
  level: 'superior',
  academicYear: YEAR,
  tutorId: null,
  delegateId: null,
  subdelegateId: null,
  archived: false,
  ...changes,
});

function openAdmin(path: string, initial?: Parameters<typeof mockAdminApi>[0]) {
  signInAs(fakeAdmin);
  const api = mockAdminApi(initial);
  const view = renderApp(path);
  return { ...view, api, user: userEvent.setup() };
}

describe('curso académico', () => {
  it.each([
    ['2026-12-06', '2026-2027'],
    ['2027-06-30', '2026-2027'],
    ['2027-07-01', '2027-2028'],
    ['2027-01-15', '2026-2027'],
  ])('el %s es el curso %s', (date, expected) => {
    expect(academicYearOf(new Date(`${date}T12:00:00`))).toBe(expected);
  });

  it('se desplaza hacia delante y hacia atrás', () => {
    expect(shiftAcademicYear('2026-2027', 1)).toBe('2027-2028');
    expect(shiftAcademicYear('2026-2027', -1)).toBe('2025-2026');
  });
});

describe('portada del panel', () => {
  it('ofrece una tarea por enlace, cada una explicada, y pasa axe', async () => {
    const { container } = openAdmin('/admin');
    await screen.findByRole('heading', { level: 1, name: 'Panel de administración' });

    expect(screen.getByRole('link', { name: /^Cursos/ })).toHaveAttribute('href', '/admin/cursos');
    expect(screen.getByRole('link', { name: /^Límites de carga/ })).toHaveAccessibleName(
      /antes de avisar al profesorado/,
    );
    expect(screen.queryByRole('navigation', { name: 'Secciones del panel' })).toBeNull();
    await expectNoA11yViolations(container);
  });
});

describe('cursos', () => {
  it('lista los cursos del año con su tutor y deja cambiar de año', async () => {
    const { api, user, container } = openAdmin('/admin/cursos', {
      courses: [
        course('2º DAW'),
        course('1º DAW', { tutorId: fakeTeachers[0].id }),
        course('1º SMR', { academicYear: shiftAcademicYear(YEAR, 1), level: 'medio' }),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Cursos' });

    const list = await screen.findByRole('list', { name: `Cursos de ${YEAR}` });
    const names = within(list)
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(names).toEqual(['1º DAW', '2º DAW']);
    expect(await within(list).findByText('Tutoría: Pablo Bases Prueba')).toBeInTheDocument();
    expect(within(list).getByText('Tutoría: sin nombrar')).toBeInTheDocument();
    expect(within(list).getAllByText('Ciclo DAW · Grado superior')).toHaveLength(2);
    const menu = screen.getByRole('navigation', { name: 'Secciones del panel' });
    expect(within(menu).getByRole('link', { name: 'Cursos' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(menu).getByRole('link', { name: 'Inicio del panel' })).toHaveAttribute(
      'href',
      '/admin',
    );
    await expectNoA11yViolations(container);

    await user.selectOptions(screen.getByLabelText('Curso académico'), shiftAcademicYear(YEAR, 1));
    expect(await screen.findByText('Ciclo DAW · Grado medio')).toBeInTheDocument();
    expect(
      api.requests.some((r) => r.query.includes(`academicYear=${shiftAcademicYear(YEAR, 1)}`)),
    ).toBe(true);
  });

  it('sin cursos, explica cómo crear el primero', async () => {
    openAdmin('/admin/cursos');
    expect(await screen.findByText(/Todavía no hay cursos en/)).toBeInTheDocument();
  });

  it('si la API falla, lo dice', async () => {
    openAdmin('/admin/cursos');
    server.use(
      http.get('/api/v1/courses', () =>
        HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'x' } }, { status: 403 }),
      ),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso');
  });
});

describe('asistente para añadir un curso', () => {
  async function fillName(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText(/^Nombre del curso/), '  1º DAW ');
    await user.type(screen.getByLabelText(/^Ciclo/), 'DAW');
  }

  it('crea el curso en 3 pasos, con el tutor elegido, y vuelve a la lista', async () => {
    const { api, user, router, container } = openAdmin('/admin/cursos');
    await user.click(await screen.findByRole('link', { name: 'Añadir un curso' }));

    await screen.findByRole('heading', { level: 1, name: 'Añadir un curso' });
    const steps = screen.getByRole('list', { name: 'Pasos' });
    expect(within(steps).getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Paso 1 de 3: Nombre del curso',
    );
    await expectNoA11yViolations(container);

    await fillName(user);
    await user.click(screen.getByRole('radio', { name: 'Grado medio' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    const step2 = screen.getByRole('heading', { level: 2 });
    expect(step2).toHaveTextContent('Paso 2 de 3: Tutor o tutora');
    expect(step2).toHaveFocus();
    // Las cuentas desactivadas no se ofrecen.
    expect(await screen.findByRole('radio', { name: /Marta Tutora Prueba/ })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Baja Prueba/ })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Lo decidiré más tarde' })).toBeChecked();
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole('radio', { name: /Marta Tutora Prueba/ }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Paso 3 de 3: Revisar y crear',
    );
    const summary = container.querySelector('dl.summary');
    expect(summary).toHaveTextContent('1º DAW');
    expect(summary).toHaveTextContent('Grado medio');
    expect(summary).toHaveTextContent(YEAR);
    expect(summary).toHaveTextContent('Marta Tutora Prueba');
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole('button', { name: 'Crear el curso' }));

    await screen.findByRole('heading', { level: 1, name: 'Cursos' });
    expect(screen.getByRole('status')).toHaveTextContent('Curso «1º DAW» creado.');
    expect(await screen.findByText('Tutoría: Marta Tutora Prueba')).toBeInTheDocument();
    expect(router.state.location.search).toBe(`?anio=${YEAR}`);
    expect(api.requests.find((r) => r.method === 'POST')?.body).toEqual({
      name: '1º DAW',
      cycle: 'DAW',
      level: 'medio',
      academicYear: YEAR,
      tutorId: fakeTeachers[1].id,
    });
  });

  it('no avanza sin nombre ni ciclo, y "Atrás" conserva lo escrito', async () => {
    const { api, user } = openAdmin('/admin/cursos/nuevo');
    await screen.findByRole('heading', { level: 1, name: 'Añadir un curso' });

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByLabelText(/^Nombre del curso/)).toHaveAccessibleDescription(
      /Escribe el nombre del curso\./,
    );
    expect(screen.getByLabelText(/^Ciclo/)).toBeInvalid();

    await fillName(user);
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Atrás' }));
    await user.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByLabelText(/^Nombre del curso/)).toHaveValue('  1º DAW ');
    expect(api.requests.filter((r) => r.method === 'POST')).toEqual([]);
  });

  it('crea el curso sin tutor y avisa si ya existe', async () => {
    const { api, user } = openAdmin(`/admin/cursos/nuevo?anio=${shiftAcademicYear(YEAR, 1)}`, {
      courses: [course('1º DAW', { academicYear: shiftAcademicYear(YEAR, 1) })],
    });
    await screen.findByRole('heading', { level: 1, name: 'Añadir un curso' });
    expect(screen.getByLabelText('Curso académico')).toHaveValue(shiftAcademicYear(YEAR, 1));
    await fillName(user);
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Lo decidiré más tarde')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Crear el curso' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe un curso con ese nombre en ese curso académico.',
    );
    expect(api.requests.find((r) => r.method === 'POST')?.body).toMatchObject({ tutorId: null });
  });

  it('sin profesorado, explica que el tutor se puede nombrar después', async () => {
    const { user } = openAdmin('/admin/cursos/nuevo');
    server.use(
      http.get('/api/v1/teachers', () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    await screen.findByRole('heading', { level: 1, name: 'Añadir un curso' });
    await fillName(user);
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText(/Todavía no hay profesorado dado de alta/)).toBeInTheDocument();
  });

  it('pide todas las páginas del profesorado', async () => {
    const { user } = openAdmin('/admin/cursos/nuevo');
    const seen: (string | null)[] = [];
    server.use(
      http.get('/api/v1/teachers', ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        seen.push(cursor);
        const teacher = cursor ? fakeTeachers[1] : fakeTeachers[0];
        return HttpResponse.json({ items: [teacher], nextCursor: cursor ? null : teacher.id });
      }),
    );
    await screen.findByRole('heading', { level: 1, name: 'Añadir un curso' });
    await fillName(user);
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByRole('radio', { name: /Marta Tutora Prueba/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Pablo Bases Prueba/ })).toBeInTheDocument();
    expect(seen).toEqual([null, fakeTeachers[0].id]);
  });
});

describe('límites de carga', () => {
  const field = (name: RegExp) => screen.getByRole('spinbutton', { name });

  async function openLimits() {
    const view = openAdmin('/admin/limites');
    await screen.findByRole('heading', { level: 1, name: 'Límites de carga' });
    await waitFor(() => {
      expect(field(/^Exámenes por semana/)).toHaveValue(3);
    });
    return view;
  }

  it('cambia un límite con confirmación y se puede deshacer', async () => {
    const { api, user, container } = await openLimits();
    expect(field(/^Exámenes por semana/)).toHaveAccessibleDescription(
      /misma semana\. Entre 1 y 20\./,
    );
    await expectNoA11yViolations(container);

    await user.clear(field(/^Exámenes por semana/));
    await user.type(field(/^Exámenes por semana/), '4');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    const dialog = await screen.findByRole('dialog', { name: '¿Guardar estos cambios?' });
    expect(dialog).toHaveTextContent('Exámenes por semana: de 3 a 4');
    await expectNoA11yViolations(container);
    await user.click(within(dialog).getByRole('button', { name: 'Sí, guardar' }));

    expect(await screen.findByText('Límites guardados.')).toBeInTheDocument();
    expect(api.requests.find((r) => r.method === 'PATCH')?.body).toEqual({ maxExamsPerWeek: 4 });
    expect(screen.getByText(/^Último cambio: .*, por Jefatura de Prueba\.$/)).toBeInTheDocument();
    expect(field(/^Exámenes por semana/)).toHaveValue(4);

    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(
      await screen.findByText('Cambio deshecho. Vuelven los límites de antes.'),
    ).toBeInTheDocument();
    expect(field(/^Exámenes por semana/)).toHaveValue(3);
    expect(screen.queryByText(/^Último cambio/)).toBeNull();
  });

  it('"Cancelar" en la confirmación no guarda nada', async () => {
    const { api, user } = await openLimits();
    await user.clear(field(/^Exámenes y entregas por día/));
    await user.type(field(/^Exámenes y entregas por día/), '5');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.requests.filter((r) => r.method === 'PATCH')).toEqual([]);
  });

  it('el aviso de deshacer desaparece a los 10 segundos', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { user } = await openLimits();
      await user.clear(field(/^Préstamos de Legado/));
      await user.type(field(/^Préstamos de Legado/), '0');
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await user.click(await screen.findByRole('button', { name: 'Sí, guardar' }));
      await screen.findByText('Límites guardados.');
      const elapsed = await advanceUntil(
        () => screen.queryByRole('button', { name: 'Deshacer' }) === null,
      );
      // 10 s, más como mucho un paso si el temporizador empezó algo tarde.
      expect(elapsed).toBeGreaterThanOrEqual(10_000);
      expect(elapsed).toBeLessThanOrEqual(12_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('comprueba los valores antes de enviar', async () => {
    const { api, user } = await openLimits();
    await user.clear(field(/^Exámenes por semana/));
    await user.type(field(/^Exámenes por semana/), '25');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(field(/^Exámenes por semana/)).toHaveAccessibleDescription(
      /Escribe un número entero entre 1 y 20\./,
    );

    await user.clear(field(/^Exámenes por semana/));
    await user.type(field(/^Exámenes por semana/), '1');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(field(/^Exámenes por día/)).toHaveAccessibleDescription(
      /no pueden ser más que los exámenes por semana/,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.requests.filter((r) => r.method === 'PATCH')).toEqual([]);
  });

  it('si no hay cambios, lo dice sin preguntar', async () => {
    const { user } = await openLimits();
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByRole('status')).toHaveTextContent('No has cambiado ningún límite.');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('si otra persona los cambió a la vez, lo explica y muestra los valores nuevos', async () => {
    const { api, user } = await openLimits();
    server.use(
      http.patch(
        '/api/v1/settings',
        () => {
          api.setLimitsBehindTheScenes({ maxExamsPerWeek: 5 });
          return HttpResponse.json(
            { error: { code: 'SETTINGS_CHANGED', message: 'x' } },
            { status: 409 },
          );
        },
        { once: true },
      ),
    );
    await user.clear(field(/^Exámenes por semana/));
    await user.type(field(/^Exámenes por semana/), '4');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await user.click(await screen.findByRole('button', { name: 'Sí, guardar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Otra persona acaba de cambiar');
    await waitFor(() => {
      expect(field(/^Exámenes por semana/)).toHaveValue(5);
    });
  });

  it('si no queda nada que deshacer, lo dice', async () => {
    const { user } = await openLimits();
    server.use(
      http.post('/api/v1/settings/undo', () =>
        HttpResponse.json({ error: { code: 'NOTHING_TO_UNDO', message: 'x' } }, { status: 409 }),
      ),
    );
    await user.clear(field(/^Exámenes por semana/));
    await user.type(field(/^Exámenes por semana/), '4');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await user.click(await screen.findByRole('button', { name: 'Sí, guardar' }));
    await user.click(await screen.findByRole('button', { name: 'Deshacer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No queda ningún cambio que deshacer.',
    );
  });

  it('está traducido', async () => {
    const { i18n } = await import('../../src/i18n');
    await i18n.changeLanguage('ca-valencia');
    openAdmin('/admin/limites');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Límits de càrrega' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('spinbutton', { name: /^Exàmens per setmana/ }),
    ).toBeInTheDocument();
  });
});
