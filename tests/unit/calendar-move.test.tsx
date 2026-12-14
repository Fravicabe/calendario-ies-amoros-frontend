import { createEvent, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockCalendarApi, TODAY } from '../mocks/calendar-api';
import { fakeCourse, fakeStudent, fakeTeacher } from '../mocks/data';

const teacherCourse = { ...fakeCourse, roles: ['teacher' as const] };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
});
afterEach(() => {
  vi.useRealTimers();
});

/** jsdom no trae DataTransfer: se le da lo mínimo que usa la aplicación. */
function drag(source: Element, target: Element) {
  const dataTransfer = { setData: vi.fn(), dropEffect: '', effectAllowed: '' };
  const start = createEvent.dragStart(source);
  Object.defineProperty(start, 'dataTransfer', { value: dataTransfer });
  fireEvent(source, start);
  const over = createEvent.dragOver(target);
  Object.defineProperty(over, 'dataTransfer', { value: dataTransfer });
  fireEvent(target, over);
  const drop = createEvent.drop(target);
  Object.defineProperty(drop, 'dataTransfer', { value: dataTransfer });
  fireEvent(target, drop);
}

describe('arrastrar una entrada a otro día', () => {
  it('el profesorado cambia la fecha soltándola en otro día', async () => {
    const api = mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [teacherCourse]);
    renderApp(`/calendario?vista=mes&fecha=${TODAY}`);

    const chip = await screen.findByRole('button', { name: /^Examen Examen tema 3/ });
    expect(chip).toHaveAttribute('draggable', 'true');
    const cell = screen.getByRole('cell', { name: /viernes, 11 de diciembre/ });
    drag(chip, cell);

    await screen.findByText(/«Examen tema 3» movida al/);
    expect(api.requests.find((r) => r.method === 'PATCH')?.body).toMatchObject({
      date: '2026-12-11',
    });
  });

  it('el alumnado no puede arrastrar', async () => {
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp(`/calendario?vista=mes&fecha=${TODAY}`);
    const chip = await screen.findByRole('button', { name: /^Examen Examen tema 3/ });
    expect(chip).not.toHaveAttribute('draggable');
  });
});

describe('tooltip de la entrada en el mes', () => {
  it('muestra el título completo con la asignatura, no la pista de arrastrar', async () => {
    mockCalendarApi({ canEdit: true });
    signInAs(fakeTeacher, [teacherCourse]);
    renderApp(`/calendario?vista=mes&fecha=${TODAY}`);

    const chip = await screen.findByRole('button', { name: /^Examen Examen tema 3/ });
    expect(chip).toHaveAttribute('draggable', 'true');
    expect(chip).toHaveAttribute('title', 'Examen tema 3 · Programación');
  });

  it('el alumnado también ve el título completo', async () => {
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp(`/calendario?vista=mes&fecha=${TODAY}`);

    const chip = await screen.findByRole('button', { name: /^Examen Examen tema 3/ });
    expect(chip).toHaveAttribute('title', 'Examen tema 3 · Programación');
  });
});
