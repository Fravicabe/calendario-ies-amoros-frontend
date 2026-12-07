import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { webcalUrl } from '../../src/features/settings/ical-api';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { fakeCourse, fakeStudent } from '../mocks/data';
import { server } from '../mocks/server';

// «Añadir a mi calendario» (T029). Enlace inventado.
const URL_1 = `https://calendario.example.test/api/v1/ical/${'a'.repeat(64)}.ics`;
const URL_2 = `https://calendario.example.test/api/v1/ical/${'b'.repeat(64)}.ics`;

function mockIcal(active: boolean) {
  const calls: string[] = [];
  const urls = [URL_1, URL_2];
  server.use(
    http.get('/api/v1/ical/token', () => HttpResponse.json({ active })),
    http.post('/api/v1/ical/token', () => {
      calls.push('POST');
      active = true;
      return HttpResponse.json({ url: urls.shift() ?? URL_2 }, { status: 201 });
    }),
    http.delete('/api/v1/ical/token', () => {
      calls.push('DELETE');
      active = false;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return calls;
}

describe('Añadir a mi calendario', () => {
  it('crea el enlace, lo enseña una vez y se copia', async () => {
    const user = userEvent.setup();
    mockIcal(false);
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/ajustes');

    await user.click(await screen.findByRole('button', { name: 'Crear mi enlace' }));
    const input = await screen.findByLabelText('Tu enlace');
    expect(input).toHaveValue(URL_1);
    expect(input).toHaveAccessibleDescription(/no se puede volver a ver/);
    expect(screen.getByRole('link', { name: 'Abrir en mi calendario' })).toHaveAttribute(
      'href',
      webcalUrl(URL_1),
    );
    await expectNoA11yViolations(container);

    await user.click(screen.getByRole('button', { name: 'Copiar el enlace' }));
    expect(await screen.findByText('Enlace copiado.')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(URL_1);
  });

  it('con un enlace activo: crear otro (confirmando) o desactivarlo', async () => {
    const user = userEvent.setup();
    const calls = mockIcal(true);
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/ajustes');

    expect(await screen.findByText(/Ya tienes un enlace activo/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Crear un enlace nuevo' }));
    let dialog = await screen.findByRole('dialog', { name: '¿Crear un enlace nuevo?' });
    await user.click(within(dialog).getByRole('button', { name: 'Crear enlace nuevo' }));
    expect(await screen.findByLabelText('Tu enlace')).toHaveValue(URL_1);

    await user.click(screen.getByRole('button', { name: 'Desactivar el enlace' }));
    dialog = await screen.findByRole('dialog', { name: '¿Desactivar el enlace?' });
    await user.click(within(dialog).getByRole('button', { name: 'Desactivar' }));
    expect(await screen.findByText('Enlace desactivado.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Tu enlace')).toBeNull();
    expect(screen.getByRole('button', { name: 'Crear mi enlace' })).toBeInTheDocument();
    expect(calls).toEqual(['POST', 'DELETE']);
  });

  it('webcal: abre la app de calendario', () => {
    expect(webcalUrl('https://x.test/a.ics')).toBe('webcal://x.test/a.ics');
  });
});
