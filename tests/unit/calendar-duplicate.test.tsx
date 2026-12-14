import type { MyCourse } from '../../src/api/client';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockCalendarApi, SUBJECT, TODAY } from '../mocks/calendar-api';
import { fakeCourse, fakeStudent, fakeTeacher } from '../mocks/data';

const primero = { ...fakeCourse, roles: ['teacher'] as MyCourse['roles'] };
const segundo = {
  ...fakeCourse,
  id: '665f0000000000000000c002',
  name: '2º DAW',
  roles: ['teacher'] as MyCourse['roles'],
};

beforeEach(() => {
  // Solo se finge la fecha: los temporizadores siguen siendo reales para user-event.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('duplicar una entrada en otro curso', () => {
  it('copia el examen en el otro curso con la misma asignatura', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [primero, segundo]);
    const { container } = renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: /^1º DAW: Examen Examen tema 3/ }));
    const detail = await screen.findByRole('dialog', { name: 'Examen tema 3' });
    await user.click(within(detail).getByRole('button', { name: 'Duplicar en otro curso' }));

    const dialog = await screen.findByRole('dialog', {
      name: 'Duplicar «Examen tema 3» en otro curso',
    });
    // Solo se ofrece el otro curso; título, fecha y asignatura vienen copiados.
    const course = within(dialog).getByLabelText('Curso');
    expect(
      within(course)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Curso', '2º DAW']);
    expect(course).toHaveValue(segundo.id);
    expect(within(dialog).getByLabelText(/^Título/)).toHaveValue('Examen tema 3');
    expect(await within(dialog).findByLabelText('Asignatura')).toHaveValue(SUBJECT.id);
    expect(within(dialog).queryByRole('radio')).toBeNull();
    await expectNoA11yViolations(container);

    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));
    // El mock avisa de sobrecarga (límite 1): se confirma.
    await user.click(await within(dialog).findByRole('button', { name: 'Guardar igualmente' }));
    await screen.findByText('«Examen tema 3» publicado.');
    expect(api.requests.find((r) => r.method === 'POST')?.body).toMatchObject({
      type: 'exam',
      title: 'Examen tema 3',
      date: TODAY,
      courseId: segundo.id,
      subjectId: SUBJECT.id,
    });
  });

  it('sin otro curso donde publicar, no hay botón', async () => {
    const user = userEvent.setup();
    mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [primero]);
    renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: /^Examen Examen tema 3/ }));
    const detail = await screen.findByRole('dialog', { name: 'Examen tema 3' });
    expect(within(detail).queryByRole('button', { name: /Duplicar/ })).toBeNull();
  });

  it('el alumnado nunca lo ve', async () => {
    const user = userEvent.setup();
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: /^Examen Examen tema 3/ }));
    const detail = await screen.findByRole('dialog', { name: 'Examen tema 3' });
    expect(within(detail).queryByRole('button', { name: /Duplicar/ })).toBeNull();
  });
});
