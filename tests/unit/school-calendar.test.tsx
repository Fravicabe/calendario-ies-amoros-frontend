import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  academicYearBounds,
  academicYearOf,
  shiftAcademicYear,
} from '../../src/features/admin/academic-year';
import { dayName, parseDate } from '../../src/features/admin/school-calendar/api';
import { i18n } from '../../src/i18n';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { fakeAdmin } from '../mocks/data';
import { mockSchoolCalendarApi } from '../mocks/school-calendar-api';

const YEAR = academicYearOf(new Date());
const START = Number(YEAR.slice(0, 4));

function openCalendar(path = '/admin/calendario-escolar') {
  signInAs(fakeAdmin);
  const api = mockSchoolCalendarApi(YEAR);
  const view = renderApp(path);
  return { ...view, api, user: userEvent.setup() };
}

const dayList = () => screen.getByRole('list', { name: `Días no lectivos de ${YEAR}` });

describe('utilidades del calendario escolar', () => {
  it('el año académico va del 1 de septiembre al 31 de agosto', () => {
    expect(academicYearBounds('2026-2027')).toEqual({ first: '2026-09-01', last: '2027-08-31' });
  });

  it('lee las fechas sin desplazarlas por la zona horaria', () => {
    const date = parseDate('2026-10-09T00:00:00.000Z');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 9, 9]);
  });

  it('usa el nombre en el idioma de la interfaz y, si falta, el castellano', () => {
    const day = { name: { es: 'Fiesta', ca: 'Festa' } };
    expect(dayName(day, 'ca-valencia')).toBe('Festa');
    expect(dayName(day, 'en')).toBe('Fiesta');
    expect(dayName(day, 'es')).toBe('Fiesta');
  });
});

describe('calendario escolar', () => {
  it('se llega desde la portada del panel', async () => {
    openCalendar('/admin');
    expect(await screen.findByRole('link', { name: /^Calendario escolar/ })).toHaveAttribute(
      'href',
      '/admin/calendario-escolar',
    );
  });

  it('muestra las clases y los días no lectivos en orden, y pasa axe', async () => {
    const { container } = openCalendar();
    await screen.findByRole('heading', { level: 2, name: '2 días no lectivos' });
    expect(screen.getByText(/^Las clases empiezan el .* y terminan el .*\.$/)).toBeInTheDocument();

    const items = within(dayList()).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Día de la Comunitat Valenciana');
    expect(items[0]).toHaveTextContent('Festivo de la Comunitat Valenciana · Fecha oficial');
    expect(items[0]).toHaveTextContent('Valencià: Dia de la Comunitat Valenciana');
    expect(items[1]).toHaveTextContent('Vacaciones de Navidad');
    expect(
      screen.getByRole('button', { name: 'Quitar Vacaciones de Navidad' }),
    ).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('avisa si el año aún no tiene calendario', async () => {
    openCalendar(`/admin/calendario-escolar?anio=${shiftAcademicYear(YEAR, 1)}`);
    expect(
      await screen.findByText(/^Todavía no hay calendario escolar para .*primavera\.$/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Añadir un día no lectivo' })).toBeNull();
  });

  it('quita un día oficial tras confirmar, y se puede deshacer', async () => {
    const { api, user } = openCalendar();
    await user.click(
      await screen.findByRole('button', { name: 'Quitar Día de la Comunitat Valenciana' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: '¿Quitar «Día de la Comunitat Valenciana»?',
    });
    expect(dialog).toHaveTextContent('Es una fecha oficial.');
    await user.click(within(dialog).getByRole('button', { name: 'Sí, quitarlo' }));

    expect(await screen.findByText('Día «Día de la Comunitat Valenciana» quitado.')).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: '1 día no lectivo' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(await screen.findByText('Cambio deshecho.')).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: '2 días no lectivos' })).toBeVisible();
    expect(api.requests.map((r) => `${r.method} ${r.path}`)).toEqual([
      `DELETE /school-calendar/${YEAR}/days/665f00000000000000000d01`,
      `POST /school-calendar/${YEAR}/undo`,
    ]);
  });

  it('"Cancelar" no quita nada', async () => {
    const { api, user } = openCalendar();
    await user.click(await screen.findByRole('button', { name: 'Quitar Vacaciones de Navidad' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.requests).toEqual([]);
  });

  it('recarga las fechas oficiales tras confirmar', async () => {
    const { api, user } = openCalendar();
    await user.click(await screen.findByRole('button', { name: 'Recargar las fechas oficiales' }));
    const dialog = await screen.findByRole('dialog', { name: '¿Recargar las fechas oficiales?' });
    expect(dialog).toHaveTextContent('no se tocan');
    await user.click(within(dialog).getByRole('button', { name: 'Sí, recargarlas' }));
    expect(await screen.findByText('Fechas oficiales recargadas.')).toBeVisible();
    expect(api.requests.at(-1)?.path).toBe(`/school-calendar/${YEAR}/import`);
  });
});

describe('añadir un día no lectivo', () => {
  const field = (name: RegExp) => screen.getByLabelText(name);

  it('añade un día de libre disposición y vuelve con "Deshacer"', async () => {
    const { api, user, container } = openCalendar();
    await user.click(await screen.findByRole('link', { name: 'Añadir un día no lectivo' }));
    await screen.findByRole('heading', { level: 1, name: 'Añadir un día no lectivo' });
    await expectNoA11yViolations(container);

    await user.type(field(/^Nombre en castellano/), 'Día de libre disposición');
    await user.type(field(/^Nombre en valenciano/), 'Dia de lliure disposició');
    await user.type(field(/^Primer día/), `${String(START)}-11-02`);
    expect(screen.getByRole('radio', { name: 'Libre disposición del centro' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Añadir el día' }));

    expect(await screen.findByText('Día «Día de libre disposición» añadido.')).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: '3 días no lectivos' })).toBeVisible();
    expect(api.requests[0]?.body).toEqual({
      from: `${String(START)}-11-02`,
      name: { es: 'Día de libre disposición', ca: 'Dia de lliure disposició' },
      scope: 'school',
    });
    const items = within(dayList()).getAllByRole('listitem');
    expect(items[1]).toHaveTextContent('Día de libre disposición');
    expect(items[1]).toHaveTextContent('Añadido a mano');

    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(await screen.findByText('Cambio deshecho.')).toBeVisible();
    expect(api.days).toHaveLength(2);
  });

  it('comprueba el nombre, las fechas y el orden antes de enviar', async () => {
    const { api, user } = openCalendar('/admin/calendario-escolar/nuevo');
    await user.click(await screen.findByRole('button', { name: 'Añadir el día' }));
    expect(field(/^Nombre en castellano/)).toHaveAccessibleDescription(
      /Escribe el nombre en castellano\./,
    );
    expect(field(/^Primer día/)).toHaveAccessibleDescription('Elige el primer día.');

    await user.type(field(/^Nombre en castellano/), 'Puente');
    await user.type(field(/^Primer día/), `${String(START)}-12-07`);
    await user.type(field(/^Último día/), `${String(START)}-12-04`);
    await user.click(screen.getByRole('button', { name: 'Añadir el día' }));
    expect(field(/^Último día/)).toHaveAccessibleDescription(
      /El último día no puede ir antes del primero\./,
    );

    await user.clear(field(/^Primer día/));
    await user.type(field(/^Primer día/), `${String(START)}-08-31`);
    await user.click(screen.getByRole('button', { name: 'Añadir el día' }));
    expect(field(/^Primer día/)).toHaveAccessibleDescription(
      `La fecha tiene que estar dentro del curso ${YEAR} (de septiembre a agosto).`,
    );
    expect(api.requests).toEqual([]);
  });

  it('está traducido', async () => {
    await i18n.changeLanguage('ca-valencia');
    try {
      openCalendar('/admin/calendario-escolar/nuevo');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Afegir un dia no lectiu' }),
      ).toBeVisible();
      expect(screen.getByRole('radio', { name: 'Festiu local (Villena)' })).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage('es');
    }
  });
});
