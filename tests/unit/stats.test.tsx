import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { academicYearOf, shiftAcademicYear } from '../../src/features/admin/academic-year';
import { statsToCsv, toCsv } from '../../src/features/admin/stats/csv';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { fakeStats, mockAdminApi } from '../mocks/admin-api';
import { fakeAdmin } from '../mocks/data';

const YEAR = academicYearOf(new Date());

function openStats(initial?: Parameters<typeof mockAdminApi>[0]) {
  signInAs(fakeAdmin);
  const api = mockAdminApi(initial);
  const view = renderApp('/admin');
  return { ...view, api, user: userEvent.setup() };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('portada del panel: resumen con estadísticas', () => {
  it('muestra las cifras clave, la carga, los avisos y pasa axe', async () => {
    const { container } = openStats();
    await screen.findByRole('heading', { level: 1, name: 'Panel de administración' });

    const kpis = await screen.findByRole('list', { name: 'Cifras clave' });
    const items = within(kpis).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Exámenes y entregas en los próximos 30 días');
    expect(items[0]).toHaveTextContent('12');
    expect(items[0]).toHaveTextContent('4 más que los 30 días anteriores');
    expect(items[1]).toHaveTextContent('La primera: 1º DAW');
    // 10 de 12 exámenes avisados con 7 días o más.
    expect(items[2]).toHaveTextContent(/83\s?%/);
    expect(items[2]).toHaveTextContent('Mediana: 10,5 días de antelación');
    expect(items[3]).toHaveTextContent('12 de 14');
    expect(items[3]).toHaveTextContent('Alumnado: 86 de 104');

    // La tabla de carga se lee celda a celda: cifra, desglose y aviso, no solo color.
    const table = screen.getByRole('table', {
      name: /Exámenes en días con clase y todas las entregas, por curso y semana/,
    });
    const daw = within(table).getByRole('row', { name: /^1º DAW/ });
    const cells = within(daw).getAllByRole('cell');
    expect(cells[2]).toHaveTextContent('4 exámenes y 0 entregas');
    expect(cells[2]).toHaveTextContent('supera el límite');
    expect(cells[3]).toHaveTextContent('sin clase');

    const alerts = screen.getByRole('region', { name: 'Avisos para jefatura' });
    expect(alerts).toHaveTextContent('4 exámenes y el límite es 3');
    expect(alerts).toHaveTextContent(
      '2º SMR: una entrega el martes, 8 de diciembre, que no hay clase.',
    );
    expect(alerts).toHaveTextContent(
      '2 profesores no han aceptado la invitación desde hace más de 7 días.',
    );
    expect(within(alerts).getByRole('link', { name: 'Nombrar tutoría' })).toHaveAttribute(
      'href',
      '/admin/cursos/665f0000000000000000c002',
    );

    const menu = screen.getByRole('navigation', { name: 'Secciones del panel' });
    expect(within(menu).getByRole('link', { name: 'Resumen' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expectNoA11yViolations(container);
  });

  it('pide las estadísticas del año elegido', async () => {
    const { api, user } = openStats();
    await screen.findByRole('list', { name: 'Cifras clave' });
    const next = shiftAcademicYear(YEAR, 1);

    await user.selectOptions(screen.getByLabelText('Curso académico'), next);

    await screen.findByRole('list', { name: 'Cifras clave' });
    expect(api.requests.some((r) => r.query.includes(`academicYear=${next}`))).toBe(true);
  });

  it('sin cursos, explica que aún no hay datos y lleva a añadirlos', async () => {
    openStats({
      stats: (year) => ({
        ...fakeStats(year),
        workload: { weeks: [], courses: [] },
      }),
    });
    expect(await screen.findByText(/aún no hay estadísticas/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Añadir cursos' })).toHaveAttribute(
      'href',
      '/admin/cursos',
    );
    expect(screen.queryByRole('button', { name: 'Descargar CSV' })).toBeVisible();
  });

  it('descarga un CSV con las tablas', async () => {
    const createObjectURL = vi.fn(() => 'blob:inventado');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const { user } = openStats();

    await user.click(await screen.findByRole('button', { name: 'Descargar CSV' }));

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:inventado');
  });
});

describe('CSV', () => {
  it('separa con punto y coma, escapa comillas y neutraliza fórmulas', () => {
    expect(
      toCsv([
        ['Curso', 'Nota'],
        ['1º DAW; mañana', 'dice "hola"'],
        ['=HYPERLINK("x")', 3],
      ]),
    ).toBe(
      ['Curso;Nota', '"1º DAW; mañana";"dice ""hola"""', `"'=HYPERLINK(""x"")";3`].join('\r\n'),
    );
  });

  it('incluye la carga, la antelación y las asignaturas', () => {
    const csv = statsToCsv(fakeStats('2026-2027'), {
      course: 'Curso',
      weekStart: 'Semana',
      exams: 'Exámenes',
      assignments: 'Entregas',
      overLimit: 'Supera',
      yes: 'sí',
      no: 'no',
      withNotice: 'Con aviso',
      rescheduled: 'Cambiados',
      subject: 'Asignatura',
    });
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Curso;Semana;Exámenes;Entregas;Supera');
    expect(lines).toContain('1º DAW;2026-12-14;4;0;sí');
    expect(lines).toContain('1º DAW;8;6;2');
    expect(lines).toContain('Entorno servidor;5;1');
  });
});
