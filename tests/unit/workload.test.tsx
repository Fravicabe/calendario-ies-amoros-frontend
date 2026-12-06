import type { MyCourse, Schemas } from '../../src/api/client';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, daysInRange, isWeekend } from '../../src/features/calendar/dates';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { TODAY } from '../mocks/calendar-api';
import { fakeCourse, fakeStudent, fakeTeacher } from '../mocks/data';
import { server } from '../mocks/server';

// Carga de un curso (P3). Datos inventados; hoy es el miércoles 9 de diciembre de 2026.
type Workload = Schemas['Workload'];

const teacherCourse = { ...fakeCourse, roles: ['teacher'] as MyCourse['roles'] };
const otherCourse = { ...teacherCourse, id: '665f0000000000000000c002', name: '1º SMR' };

/** El jueves 10 está cargado, el viernes 11 tiene una nota del grupo y el 8 es festivo. */
function workloadFor(courseId: string, from: string, to: string): Workload {
  const days = daysInRange(from, to).map((date) => {
    const weekend = isWeekend(date);
    const holiday = date === '2026-12-08';
    return {
      date,
      lective: !weekend && !holiday,
      ...(weekend ? { nonLective: { date, reason: 'weekend' as const } } : {}),
      ...(holiday
        ? { nonLective: { date, reason: 'holiday' as const, name: 'Inmaculada Concepción' } }
        : {}),
      exams: date === '2026-12-10' ? 2 : date === TODAY ? 1 : 0,
      assignments: date === '2026-12-10' ? 1 : 0,
      groupNotes: date === '2026-12-11' ? 1 : 0,
      loaded: date === '2026-12-10',
    };
  });
  const weeks = [];
  for (let start = from; start <= to; start = addDays(start, 7)) {
    const end = addDays(start, 6);
    const inWeek = days.filter((d) => d.date >= start && d.date <= end);
    const exams = inWeek.reduce((sum, d) => sum + d.exams, 0);
    weeks.push({
      week: start,
      start,
      end,
      exams,
      assignments: inWeek.reduce((sum, d) => sum + d.assignments, 0),
      overloaded: exams > 2,
    });
  }
  return {
    courseId,
    from,
    to,
    limits: { maxExamsPerWeek: 2, maxExamsPerDay: 2, maxItemsPerDay: 3 },
    weeks,
    days,
  };
}

function mockWorkload() {
  const requests: string[] = [];
  server.use(
    http.get('/api/v1/courses/:id/workload', ({ request, params }) => {
      const url = new URL(request.url);
      requests.push(`${String(params.id)}${url.search}`);
      return HttpResponse.json(
        workloadFor(
          String(params.id),
          url.searchParams.get('from') ?? '',
          url.searchParams.get('to') ?? '',
        ),
      );
    }),
    http.get('/api/v1/courses', () =>
      HttpResponse.json({
        items: [teacherCourse, otherCourse].map((c) => ({
          id: c.id,
          name: c.name,
          academicYear: c.academicYear,
        })),
        nextCursor: null,
      }),
    ),
  );
  return requests;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('vista de carga (P3)', () => {
  it('muestra 8 semanas con cifras, días cargados, festivos y el límite semanal', async () => {
    const requests = mockWorkload();
    signInAs(fakeTeacher, [teacherCourse]);
    const { container } = renderApp('/carga');

    const table = await screen.findByRole('table', { name: 'Carga de 1º DAW por semanas y días' });
    expect(requests).toEqual([`${fakeCourse.id}?from=2026-12-07&to=2027-01-31`]);
    expect(within(table).getAllByRole('row')).toHaveLength(9);
    // Cada celda dice la cifra y el estado con texto, no solo con color.
    const today = within(table).getByRole('link', { name: '9 dic' }).closest('td');
    expect(today).toHaveAttribute('aria-current', 'date');
    expect(today).toHaveTextContent('1 examen');
    const busy = within(table).getByRole('link', { name: '10 dic' }).closest('td');
    expect(busy).toHaveTextContent('2 exámenes · 1 entrega');
    expect(busy).toHaveTextContent('Día cargado');
    expect(within(table).getByText('Inmaculada Concepción')).toBeInTheDocument();
    expect(within(table).getByText('1 nota del grupo')).toBeInTheDocument();
    const firstWeek = within(table).getByRole('link', { name: '9 dic' }).closest('tr');
    expect(firstWeek).toHaveTextContent('3 exámenes · 1 entrega');
    expect(firstWeek).toHaveTextContent('Más de 2 exámenes');
    // Cada día lleva a esa semana en el calendario del curso.
    expect(within(table).getByRole('link', { name: '10 dic' })).toHaveAttribute(
      'href',
      `/calendario?vista=semana&fecha=2026-12-10&curso=${fakeCourse.id}`,
    );
    await expectNoA11yViolations(container);
  });

  it('cambia de semanas y de curso, y lo guarda en la dirección', async () => {
    const user = userEvent.setup();
    const requests = mockWorkload();
    signInAs(fakeTeacher, [teacherCourse, otherCourse]);
    const { router } = renderApp('/carga');
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: '8 semanas siguientes' }));
    await screen.findByRole('link', { name: '1 feb' });
    expect(router.state.location.search).toBe('?desde=2027-02-01');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Curso' }), '1º SMR');
    await screen.findByRole('table', { name: 'Carga de 1º SMR por semanas y días' });
    expect(requests.at(-1)).toBe(`${otherCourse.id}?from=2027-02-01&to=2027-03-28`);

    await user.click(screen.getByRole('button', { name: 'Hoy' }));
    await screen.findByRole('link', { name: '9 dic' });
  });

  it('la jefatura elige entre todos los cursos', async () => {
    const user = userEvent.setup();
    const requests = mockWorkload();
    signInAs({ ...fakeTeacher, headOfStudies: true }, []);
    renderApp('/carga');

    const select = await screen.findByRole('combobox', { name: 'Curso' });
    await user.selectOptions(select, '1º SMR');
    await screen.findByRole('table', { name: 'Carga de 1º SMR por semanas y días' });
    expect(requests.at(-1)).toMatch(new RegExp(`^${otherCourse.id}`));
  });

  it('el alumnado ve solo sus semanas más cargadas y puede ver todas (P3.5)', async () => {
    const user = userEvent.setup();
    const requests = mockWorkload();
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/carga');

    const section = await screen.findByRole('region', { name: 'Semanas más cargadas' });
    expect(screen.queryByRole('table')).toBeNull();
    expect(requests).toEqual([`${fakeCourse.id}?from=2026-12-07&to=2027-01-31`]);
    // Solo hay carga la primera semana: es la única que sale.
    const items = within(section).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('3 exámenes · 1 entrega');
    expect(items[0]).toHaveTextContent('Más de 2 exámenes');
    expect(items[0]).toHaveTextContent('Días cargados: jueves');
    expect(within(section).getByRole('link', { name: /7.*13 dic/ })).toHaveAttribute(
      'href',
      `/calendario?vista=semana&fecha=2026-12-07&curso=${fakeCourse.id}`,
    );
    await expectNoA11yViolations(container);

    await user.click(screen.getByRole('button', { name: 'Ver las 8 semanas' }));
    const all = screen.getByRole('region', { name: 'Todas las semanas' });
    expect(within(all).getAllByRole('listitem')).toHaveLength(8);
    expect(within(all).getAllByText('Nada')).toHaveLength(7);
  });

  it('sin cursos, lo explica', async () => {
    mockWorkload();
    signInAs(fakeTeacher, []);
    renderApp('/carga');
    expect(await screen.findByText('No das clase en ningún curso todavía.')).toBeInTheDocument();
  });
});
