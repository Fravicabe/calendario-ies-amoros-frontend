import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockCalendarApi, TODAY } from '../mocks/calendar-api';
import { fakeCourse, fakeStudent } from '../mocks/data';

beforeEach(() => {
  // Solo se finge la fecha: los temporizadores siguen siendo reales para user-event.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('entrega hecha (privado)', () => {
  it('el alumno la marca, se ve tachada y con la palabra, y la puede quitar', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/calendario?vista=lista');

    await user.click(
      await screen.findByRole('button', { name: /^Entrega Práctica de formularios/ }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Práctica de formularios' });
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como hecha' }));

    expect(
      await screen.findByText('«Práctica de formularios» marcada como hecha. Solo la ves tú.'),
    ).toBeInTheDocument();
    expect(api.requests.find((r) => r.path.endsWith('/done'))?.method).toBe('PUT');
    const card = await screen.findByRole('button', {
      name: /^Entrega Hecha Práctica de formularios/,
    });
    expect(card).toBeInTheDocument();
    await expectNoA11yViolations(container);

    await user.click(card);
    const again = await screen.findByRole('dialog', { name: 'Práctica de formularios' });
    await user.click(within(again).getByRole('button', { name: 'Quitar de hechas' }));
    expect(
      await screen.findByText('«Práctica de formularios» ya no está marcada como hecha.'),
    ).toBeInTheDocument();
    expect(api.requests.filter((r) => r.path.endsWith('/done')).map((r) => r.method)).toEqual([
      'PUT',
      'DELETE',
    ]);
  });

  it('solo las entregas tienen el botón', async () => {
    const user = userEvent.setup();
    mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario?vista=lista');

    await user.click(await screen.findByRole('button', { name: /^Examen Examen tema 3/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Examen tema 3' });
    expect(within(dialog).queryByRole('button', { name: /hecha/i })).toBeNull();
  });
});
