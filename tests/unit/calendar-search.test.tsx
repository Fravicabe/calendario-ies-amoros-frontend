import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockCalendarApi, TODAY } from '../mocks/calendar-api';
import { fakeCourse, fakeStudent } from '../mocks/data';

beforeEach(() => {
  // Solo se finge la fecha: la espera entre teclas usa temporizadores reales.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00`));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('búsqueda por título (P1.4)', () => {
  it('encuentra sin mayúsculas ni tildes y abre el detalle', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/calendario?vista=lista&fecha=2027-03-01');

    const search = await screen.findByRole('searchbox', { name: 'Buscar por título' });
    expect(search).toHaveAccessibleDescription(/al menos 2 letras/);
    await user.type(search, 'TEMA');

    const results = await screen.findByRole('list', { name: 'Resultados de la búsqueda' });
    expect(screen.getByText('1 resultado.')).toBeInTheDocument();
    expect(within(results).getByText('9 dic')).toBeInTheDocument();
    const found = within(results).getByRole('button', { name: /Examen tema 3/ });
    expect(found).toHaveAccessibleName(/Programación/);
    expect(api.requests.find((r) => r.path === '/calendar/search')?.query).toBe('?q=TEMA');
    await expectNoA11yViolations(container);

    await user.click(found);
    const detail = await screen.findByRole('dialog', { name: 'Examen tema 3' });
    expect(within(detail).getByText(/Programación/)).toBeInTheDocument();
    // El calendario se ha movido a la fecha de la entrada.
    await user.click(within(detail).getByRole('button', { name: 'Cerrar' }));
    const nav = screen.getByRole('navigation', { name: 'Cambiar de fechas' });
    expect(within(nav).getByRole('heading', { level: 2 })).toHaveTextContent('diciembre de 2026');
  });

  it('con una sola letra no busca; si no hay nada, lo dice', async () => {
    const user = userEvent.setup();
    const api = mockCalendarApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario?vista=lista');

    const search = await screen.findByRole('searchbox', { name: 'Buscar por título' });
    await user.type(search, 'x{Enter}');
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(api.requests.some((r) => r.path === '/calendar/search')).toBe(false);

    await user.type(search, 'yz{Enter}');
    expect(await screen.findByText('No hay nada con «xyz».')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Resultados de la búsqueda' })).toBeNull();
  });
});
