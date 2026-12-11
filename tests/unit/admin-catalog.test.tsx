import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Schemas } from '../../src/api/client';
import { academicYearOf } from '../../src/features/admin/academic-year';
import { expectNoA11yViolations } from '../helpers/axe';
import { advanceUntil } from '../helpers/timers';
import { renderApp, signInAs } from '../helpers/render-app';
import { fakeTeachers, mockAdminApi } from '../mocks/admin-api';
import { fakeAdmin, fakeTeacher } from '../mocks/data';

// Parte 2 del panel: profesorado, asignaturas y cambiar o archivar cursos. Datos inventados.
const YEAR = academicYearOf(new Date());

const course = (id: string, name: string, changes: Partial<Schemas['Course']> = {}) => ({
  id,
  name,
  cycle: 'DAW',
  level: 'superior' as const,
  academicYear: YEAR,
  tutorId: null,
  delegateId: null,
  subdelegateId: null,
  archived: false,
  ...changes,
});
const DAW1 = course('665f0000000000000000c001', '1º DAW', { tutorId: fakeTeachers[0].id });
const DAW2 = course('665f0000000000000000c002', '2º DAW');

function openAdmin(path: string, initial?: Parameters<typeof mockAdminApi>[0]) {
  signInAs(fakeAdmin);
  const api = mockAdminApi(initial);
  const view = renderApp(path);
  return { ...view, api, user: userEvent.setup() };
}

describe('portada', () => {
  it('ofrece también profesorado y asignaturas', async () => {
    openAdmin('/admin');
    expect(await screen.findByRole('link', { name: /^Profesorado/ })).toHaveAttribute(
      'href',
      '/admin/profesorado',
    );
    expect(screen.getByRole('link', { name: /^Asignaturas/ })).toHaveAttribute(
      'href',
      '/admin/asignaturas',
    );
  });
});

describe('jefatura de estudios (P9)', () => {
  it('la administración la da y la quita desde el profesorado', async () => {
    const { api, user } = openAdmin('/admin/profesorado');
    const name = 'Dar jefatura de estudios a Pablo Bases Prueba';
    await user.click(await screen.findByRole('button', { name }));
    expect(
      await screen.findByRole('button', {
        name: 'Quitar jefatura de estudios a Pablo Bases Prueba',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Jefatura de estudios')).toBeInTheDocument();
    expect(api.requests.find((r) => r.path.endsWith('/head-of-studies'))).toMatchObject({
      method: 'PUT',
      path: `/teachers/${fakeTeachers[0].id}/head-of-studies`,
    });
    // A quien tiene la cuenta desactivada no se le ofrece.
    expect(
      screen.queryByRole('button', { name: /jefatura de estudios a Baja Prueba/ }),
    ).not.toBeInTheDocument();
  });

  it('la jefatura usa el panel, pero no gestiona administración ni jefaturas', async () => {
    signInAs({ ...fakeTeacher, headOfStudies: true }, []);
    mockAdminApi();
    renderApp('/admin/profesorado');
    const list = await screen.findByRole('group', { name: 'Profesorado' });
    expect(within(list).queryByRole('button', { name: /jefatura/ })).not.toBeInTheDocument();
    const menu = screen.getByRole('navigation', { name: 'Secciones del panel' });
    expect(within(menu).queryByRole('link', { name: /Administración/ })).not.toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: /Profesorado/ })).toBeInTheDocument();
  });
});

describe('profesorado', () => {
  it('lista el profesorado con su estado y pasa axe', async () => {
    const { container } = openAdmin('/admin/profesorado');
    const list = await screen.findByRole('group', { name: 'Profesorado' });
    expect(within(list).getAllByRole('heading', { level: 3 })).toHaveLength(3);
    expect(within(list).getByText(/^Invitación pendiente/)).toBeInTheDocument();
    expect(within(list).getByText('Cuenta activa')).toBeInTheDocument();
    expect(within(list).getByText('Cuenta desactivada')).toBeInTheDocument();
    // Solo se puede reenviar a quien aún no ha activado su cuenta.
    expect(within(list).getAllByRole('button', { name: /^Reenviar la invitación/ })).toHaveLength(
      1,
    );
    expect(
      within(list).getByRole('button', { name: 'Reenviar la invitación a Marta Tutora Prueba' }),
    ).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('reenvía la invitación por correo', async () => {
    const { api, user } = openAdmin('/admin/profesorado');
    await user.click(await screen.findByRole('button', { name: /^Reenviar la invitación/ }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      /^Hecho:Invitación enviada a Marta Tutora Prueba\. El enlace vale hasta el/,
    );
    expect(api.requests.find((r) => r.path.includes('/resend'))).toMatchObject({
      path: `/invitations/${fakeTeachers[1].id}/resend`,
      body: { deliver: 'email' },
    });
  });

  it('si el correo no sale, muestra el enlace para copiarlo', async () => {
    const { user, container } = openAdmin('/admin/profesorado', { mailWorks: false });
    await user.click(await screen.findByRole('button', { name: /^Reenviar la invitación/ }));
    expect(
      await screen.findByText(/No se pudo enviar el correo a Marta Tutora Prueba/),
    ).toBeVisible();
    const link = screen.getByLabelText('Enlace de invitación');
    expect(link).toHaveValue('https://calendario.example.test/activar#enlace-inventado');
    await user.click(screen.getByRole('button', { name: 'Copiar el enlace' }));
    expect(await screen.findByText('Enlace copiado.')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      'https://calendario.example.test/activar#enlace-inventado',
    );
    await expectNoA11yViolations(container);
  });

  it('da de alta a un profesor y vuelve a la lista con el resultado', async () => {
    const { api, user, router } = openAdmin('/admin/profesorado');
    await user.click(await screen.findByRole('link', { name: 'Dar de alta a un profesor' }));
    await screen.findByRole('heading', { level: 1, name: 'Dar de alta a un profesor' });

    await user.click(screen.getByRole('button', { name: 'Dar de alta y enviar la invitación' }));
    expect(screen.getByLabelText(/^Nombre y apellidos/)).toHaveAccessibleDescription(
      'Escribe el nombre del profesor.',
    );
    await user.type(screen.getByLabelText(/^Nombre y apellidos/), 'Luisa Nueva Prueba');
    await user.type(screen.getByLabelText(/^Correo del centro/), 'luisa@gmail.com');
    await user.click(screen.getByRole('button', { name: 'Dar de alta y enviar la invitación' }));
    expect(screen.getByLabelText(/^Correo del centro/)).toHaveAccessibleDescription(
      /Escribe un correo que termine en @edu\.gva\.es\./,
    );

    await user.clear(screen.getByLabelText(/^Correo del centro/));
    await user.type(screen.getByLabelText(/^Correo del centro/), ' Luisa.Nueva@EDU.gva.es ');
    await user.selectOptions(screen.getByLabelText('Idioma de la invitación'), 'ca-valencia');
    await user.click(screen.getByRole('button', { name: 'Dar de alta y enviar la invitación' }));

    expect(await screen.findByText(/^Invitación enviada a Luisa Nueva Prueba/)).toBeVisible();
    expect(router.state.location.pathname).toBe('/admin/profesorado');
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Luisa Nueva Prueba' }),
    ).toBeVisible();
    expect(api.requests.find((r) => r.method === 'POST')?.body).toEqual({
      name: 'Luisa Nueva Prueba',
      email: 'luisa.nueva@edu.gva.es',
      locale: 'ca-valencia',
    });
  });

  it('avisa si el correo ya tiene cuenta', async () => {
    const { user } = openAdmin('/admin/profesorado/nuevo');
    await screen.findByRole('heading', { level: 1, name: 'Dar de alta a un profesor' });
    await user.type(screen.getByLabelText(/^Nombre y apellidos/), 'Repetido');
    await user.type(screen.getByLabelText(/^Correo del centro/), fakeTeachers[0].email);
    await user.click(screen.getByRole('button', { name: 'Dar de alta y enviar la invitación' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya hay una cuenta con ese correo.');
  });
});

describe('asignaturas', () => {
  const subject = {
    id: '665f0000000000000000b001',
    name: 'Bases de Datos',
    academicYear: YEAR,
    courseIds: [DAW1.id],
    teacherIds: [fakeTeachers[0].id, fakeTeachers[1].id],
  };

  it('lista las asignaturas con sus cursos y su profesorado', async () => {
    const { container } = openAdmin('/admin/asignaturas', {
      courses: [DAW1, DAW2],
      subjects: [subject],
    });
    const list = await screen.findByRole('group', { name: `Asignaturas de ${YEAR}` });
    expect(await within(list).findByText('Cursos: 1º DAW')).toBeInTheDocument();
    expect(
      await within(list).findByText('Profesorado: Pablo Bases Prueba y Marta Tutora Prueba'),
    ).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('sin asignaturas, lo dice', async () => {
    openAdmin('/admin/asignaturas');
    expect(await screen.findByText(/Todavía no hay asignaturas en/)).toBeInTheDocument();
  });

  it('crea una asignatura con cursos y profesorado', async () => {
    const { api, user, container } = openAdmin('/admin/asignaturas', { courses: [DAW1, DAW2] });
    await user.click(await screen.findByRole('link', { name: 'Añadir una asignatura' }));
    await screen.findByRole('heading', { level: 1, name: 'Añadir una asignatura' });

    await user.click(screen.getByRole('button', { name: 'Crear la asignatura' }));
    expect(screen.getByLabelText(/^Nombre de la asignatura/)).toBeInvalid();

    await user.type(screen.getByLabelText(/^Nombre de la asignatura/), ' IPE ');
    await user.click(await screen.findByRole('checkbox', { name: '1º DAW' }));
    await user.click(screen.getByRole('checkbox', { name: '2º DAW' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Marta Tutora Prueba' }));
    expect(screen.queryByRole('checkbox', { name: 'Baja Prueba' })).toBeNull();
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole('button', { name: 'Crear la asignatura' }));

    expect(await screen.findByText('Asignatura «IPE» guardada.')).toBeInTheDocument();
    expect(api.requests.find((r) => r.method === 'POST')?.body).toEqual({
      name: 'IPE',
      academicYear: YEAR,
      courseIds: [DAW1.id, DAW2.id],
      teacherIds: [fakeTeachers[1].id],
    });
  });

  it('cambia una asignatura: quitar un curso y un profesor', async () => {
    const { api, user } = openAdmin(`/admin/asignaturas`, {
      courses: [DAW1, DAW2],
      subjects: [subject],
    });
    await user.click(await screen.findByRole('link', { name: 'Cambiar Bases de Datos' }));
    await screen.findByRole('heading', { level: 1, name: 'Cambiar Bases de Datos' });
    expect(await screen.findByRole('checkbox', { name: '1º DAW' })).toBeChecked();

    await user.click(screen.getByRole('checkbox', { name: '1º DAW' }));
    await user.click(screen.getByRole('checkbox', { name: '2º DAW' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Pablo Bases Prueba' }));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Asignatura «Bases de Datos» guardada.')).toBeInTheDocument();
    expect(api.requests.find((r) => r.method === 'PATCH')).toMatchObject({
      path: `/subjects/${subject.id}`,
      body: { name: 'Bases de Datos', courseIds: [DAW2.id], teacherIds: [fakeTeachers[1].id] },
    });
  });

  it('si la asignatura no existe, lo dice', async () => {
    openAdmin('/admin/asignaturas/665f0000000000000000b999');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'No encontramos esa asignatura' }),
    ).toBeInTheDocument();
  });
});

describe('cambiar y archivar un curso', () => {
  it('cambia el nombre y la tutoría', async () => {
    const { api, user, container } = openAdmin('/admin/cursos', { courses: [DAW1, DAW2] });

    await user.click(await screen.findByRole('link', { name: 'Cambiar 1º DAW' }));
    await screen.findByRole('heading', { level: 1, name: 'Cambiar 1º DAW' });
    expect(screen.getByLabelText(/^Nombre del curso/)).toHaveValue('1º DAW');
    await expectNoA11yViolations(container);

    await user.clear(screen.getByLabelText(/^Nombre del curso/));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(screen.getByLabelText(/^Nombre del curso/)).toBeInvalid();

    await user.type(screen.getByLabelText(/^Nombre del curso/), '1º DAW B');
    await user.selectOptions(screen.getByLabelText('Tutor o tutora'), 'Marta Tutora Prueba');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Curso «1º DAW B» guardado.')).toBeInTheDocument();
    expect(await screen.findByText('Tutoría: Marta Tutora Prueba')).toBeInTheDocument();
    expect(api.requests.find((r) => r.method === 'PATCH')?.body).toEqual({
      name: '1º DAW B',
      cycle: 'DAW',
      level: 'superior',
      tutorId: fakeTeachers[1].id,
    });
  });

  it('archiva con confirmación y se puede deshacer', async () => {
    const { api, user, container } = openAdmin(`/admin/cursos/${DAW2.id}`, {
      courses: [DAW1, DAW2],
    });
    await screen.findByRole('heading', { level: 1, name: 'Cambiar 2º DAW' });
    await user.click(screen.getByRole('button', { name: 'Archivar el curso' }));
    const dialog = await screen.findByRole('dialog', { name: '¿Archivar 2º DAW?' });
    await expectNoA11yViolations(container);
    // "Cancelar" va primero y recibe el foco.
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(api.requests.filter((r) => r.method === 'PATCH')).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Archivar el curso' }));
    await user.click(await screen.findByRole('button', { name: 'Sí, archivar' }));

    expect(await screen.findByText('Curso «2º DAW» archivado.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: '2º DAW' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Deshacer' }));

    expect(await screen.findByText('Curso «2º DAW» recuperado.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 3, name: '2º DAW' })).toBeInTheDocument();
    expect(api.requests.filter((r) => r.method === 'PATCH').map((r) => r.body)).toEqual([
      { archived: true },
      { archived: false },
    ]);
  });

  it('el aviso de archivado desaparece a los 10 segundos', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { user } = openAdmin(`/admin/cursos/${DAW2.id}`, { courses: [DAW2] });
      await user.click(await screen.findByRole('button', { name: 'Archivar el curso' }));
      await user.click(await screen.findByRole('button', { name: 'Sí, archivar' }));
      await screen.findByText('Curso «2º DAW» archivado.');
      const elapsed = await advanceUntil(
        () => screen.queryByText('Curso «2º DAW» archivado.') === null,
      );
      // 10 s, más como mucho un paso si el temporizador empezó algo tarde.
      expect(elapsed).toBeGreaterThanOrEqual(10_000);
      expect(elapsed).toBeLessThanOrEqual(12_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('si el curso no existe, lo dice', async () => {
    openAdmin('/admin/cursos/665f0000000000000000c999');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'No encontramos ese curso' }),
    ).toBeInTheDocument();
  });
});

describe('alumnado desde el panel', () => {
  it('muestra los cursos en tarjetas con «Invitar alumnos» a la vista', async () => {
    const { container, user, router } = openAdmin('/admin/alumnado', {
      // Objetos nuevos: otras pruebas cambian DAW1 y DAW2 en el simulador.
      courses: [
        course(DAW1.id, '1º DAW', { tutorId: fakeTeachers[0].id }),
        course(DAW2.id, '2º DAW'),
        course('665f0000000000000000c003', '1º SMR', { cycle: 'SMR' }),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Alumnado' });
    const menu = screen.getByRole('navigation', { name: 'Secciones del panel' });
    expect(within(menu).getByRole('link', { name: 'Alumnado' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const daw = await screen.findByRole('list', { name: 'DAW' });
    expect(
      within(daw)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['1º DAW', '2º DAW']);
    expect(within(daw).getByText('Tutoría: Pablo Bases Prueba')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'SMR' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole('link', { name: 'Invitar alumnos 2º DAW' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(
        '/admin/alumnado/665f0000000000000000c002/invitar',
      );
    });
  });
});
