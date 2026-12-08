import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockAdminsApi } from '../mocks/admins-api';
import { fakeAdmin } from '../mocks/data';

// Ceder la administración. Solo datos inventados.
const jefatura = {
  id: '665f0000000000000000e002',
  name: 'Jefatura Activa Prueba',
  email: 'jefatura.activa@edu.gva.es',
  status: 'active' as const,
  locale: 'es' as const,
  headOfStudies: false,
  legacyManager: false,
};

function openAdmins(path = '/admin/administracion', extra: (typeof jefatura)[] = []) {
  signInAs(fakeAdmin);
  const api = mockAdminsApi(extra);
  const view = renderApp(path);
  return { ...view, api, user: userEvent.setup() };
}

describe('administración', () => {
  it('se llega desde la portada del panel', async () => {
    openAdmins('/admin');
    expect(await screen.findByRole('link', { name: 'Cuentas de administración' })).toHaveAttribute(
      'href',
      '/admin/administracion',
    );
  });

  it('lista las cuentas, marca la propia y pasa axe', async () => {
    const { container } = openAdmins(undefined, [jefatura]);
    const list = await screen.findByRole('list', { name: 'Administración' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(list).getByRole('heading', { name: 'Jefatura de Prueba (tú)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Retirar mi cuenta' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Retirar Jefatura Activa Prueba' })).toBeVisible();
    await expectNoA11yViolations(container);
  });

  it('invita a otra persona con correo @edu.gva.es', async () => {
    const { api, user, container } = openAdmins();
    await user.click(await screen.findByRole('link', { name: 'Invitar a otra persona' }));
    await screen.findByRole('heading', { level: 1, name: 'Invitar a otra persona' });
    await expectNoA11yViolations(container);

    await user.type(screen.getByLabelText(/^Nombre y apellidos/), 'Jefatura Nueva');
    await user.type(screen.getByLabelText(/^Correo del centro/), 'alumno@alu.edu.gva.es');
    await user.click(screen.getByRole('button', { name: 'Invitar y enviar la invitación' }));
    expect(screen.getByLabelText(/^Correo del centro/)).toHaveAccessibleDescription(
      /Escribe un correo que termine en @edu\.gva\.es\./,
    );
    expect(api.requests).toEqual([]);

    await user.clear(screen.getByLabelText(/^Correo del centro/));
    await user.type(screen.getByLabelText(/^Correo del centro/), 'jefatura.nueva@edu.gva.es');
    await user.click(screen.getByRole('button', { name: 'Invitar y enviar la invitación' }));

    expect(await screen.findByText(/^Invitación enviada/)).toBeVisible();
    expect(await screen.findByRole('heading', { name: 'Jefatura Nueva' })).toBeVisible();
    expect(api.requests[0]?.body).toEqual({
      name: 'Jefatura Nueva',
      email: 'jefatura.nueva@edu.gva.es',
      locale: 'es',
    });
  });

  it('no deja retirar la última cuenta activa', async () => {
    const { user } = openAdmins();
    await user.click(await screen.findByRole('button', { name: 'Retirar mi cuenta' }));
    const dialog = await screen.findByRole('dialog', {
      name: '¿Retirar tu cuenta de administración?',
    });
    expect(dialog).toHaveTextContent('Hazlo solo cuando la otra persona ya haya entrado');
    await user.click(within(dialog).getByRole('button', { name: 'Sí, retirarla' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Es la última cuenta de administración activa.',
    );
  });

  it('cede la administración: retirar la cuenta propia cierra la sesión', async () => {
    const { user, router, api } = openAdmins(undefined, [jefatura]);
    await user.click(await screen.findByRole('button', { name: 'Retirar mi cuenta' }));
    await user.click(await screen.findByRole('button', { name: 'Sí, retirarla' }));
    await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
    expect(router.state.location.pathname).toBe('/entrar');
    expect(api.requests).toEqual([
      { method: 'DELETE', path: `/admins/${fakeAdmin.id}`, body: null },
    ]);
  });

  it('retira a otra persona y lo confirma', async () => {
    const { user } = openAdmins(undefined, [jefatura]);
    await user.click(await screen.findByRole('button', { name: 'Retirar Jefatura Activa Prueba' }));
    const dialog = await screen.findByRole('dialog', {
      name: '¿Retirar a Jefatura Activa Prueba de la administración?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Sí, retirarla' }));
    expect(await screen.findByText('Cuenta de Jefatura Activa Prueba retirada.')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Jefatura Activa Prueba' })).toBeNull();
  });
});
