import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockCalendarApi, TODAY } from '../mocks/calendar-api';
import { fakeCourse, fakeStudent } from '../mocks/data';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('imprimir el calendario', () => {
  it('el botón abre el diálogo de impresión del navegador', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const user = userEvent.setup();
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario?vista=mes');
    await user.click(await screen.findByRole('button', { name: 'Imprimir o guardar PDF' }));
    expect(print).toHaveBeenCalledOnce();
  });
});
