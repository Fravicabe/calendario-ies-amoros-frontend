import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isOverdue } from '../../src/features/calendar/overdue';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockCalendarApi, SUBJECT, TODAY } from '../mocks/calendar-api';
import { fakeCourse, fakeStudent, fakeTeacher } from '../mocks/data';

// Hoy es el 9 de diciembre: la memoria era para el 7 y nadie la ha marcado como hecha.
const past = {
  courseId: fakeCourse.id,
  authorId: fakeTeacher.id,
  visibility: 'course',
  hidden: false,
  canHide: false,
  canEdit: false,
  type: 'assignment',
  subjectId: SUBJECT.id,
} as const;
const extra = [
  {
    ...past,
    id: '665f00000000000000e00010',
    title: 'Memoria del proyecto',
    date: '2026-12-07',
    endDate: '2026-12-07',
    done: false,
  },
  {
    ...past,
    id: '665f00000000000000e00011',
    title: 'Ejercicios de bucles',
    date: '2026-12-08',
    endDate: '2026-12-08',
    done: true,
  },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('isOverdue', () => {
  it('solo entregas sin hacer cuyo último día ya pasó', () => {
    const entry = { type: 'assignment', done: false, endDate: '2026-12-08' } as const;
    expect(isOverdue(entry, TODAY)).toBe(true);
    expect(isOverdue({ ...entry, endDate: TODAY }, TODAY)).toBe(false);
    expect(isOverdue({ ...entry, done: true }, TODAY)).toBe(false);
    expect(isOverdue({ ...entry, type: 'exam' }, TODAY)).toBe(false);
    expect(isOverdue({ ...entry, type: 'event' }, TODAY)).toBe(false);
  });
});

describe('entrega atrasada (alumnado)', () => {
  it('lleva «Atrasada» en el nombre, visible en la lista y con aviso en el detalle', async () => {
    const user = userEvent.setup();
    mockCalendarApi({ extra });
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/calendario?vista=lista');

    const card = await screen.findByRole('button', {
      name: /^Entrega Atrasada Memoria del proyecto/,
    });
    expect(within(card).getByText('Atrasada')).toBeVisible();
    expect(within(card).getByTitle('Atrasada')).toBeInTheDocument();
    // Hecha o todavía en plazo: sin marca.
    expect(
      screen.getByRole('button', { name: /^Entrega Hecha Ejercicios de bucles/ }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /^Entrega Práctica de formularios/ })).toBeVisible();
    expect(screen.getAllByText('Atrasada')).toHaveLength(1);
    await expectNoA11yViolations(container);

    await user.click(card);
    const dialog = await screen.findByRole('dialog', { name: 'Memoria del proyecto' });
    expect(within(dialog).getByText(/no la has marcado como hecha/)).toBeVisible();

    // Al marcarla como hecha deja de estar atrasada.
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como hecha' }));
    expect(
      await screen.findByRole('button', { name: /^Entrega Hecha Memoria del proyecto/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Atrasada')).toBeNull();
  });

  it('en el mes: icono con «Atrasada» al pasar el ratón y en el nombre accesible', async () => {
    mockCalendarApi({ extra });
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario?vista=mes');

    const chip = await screen.findByRole('button', {
      name: /^Entrega Atrasada Memoria del proyecto/,
    });
    expect(chip).toHaveClass('entry--overdue');
    expect(within(chip).getByTitle('Atrasada')).toBeInTheDocument();
  });
});

describe('profesorado', () => {
  it('nunca ve entregas atrasadas: no entrega nada', async () => {
    mockCalendarApi({ extra });
    signInAs(fakeTeacher, [{ ...fakeCourse, roles: ['teacher' as const] }]);
    renderApp('/calendario?vista=lista');

    expect(
      await screen.findByRole('button', { name: /^Entrega Memoria del proyecto/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Atrasada')).toBeNull();
  });
});
