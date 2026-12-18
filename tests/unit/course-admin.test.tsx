import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MyCourse } from '../../src/api/client';
import { parseEmails } from '../../src/features/course-admin/parse-emails';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { advanceUntil } from '../helpers/timers';
import { COURSE_ID, fakeSubjects, mockCourseAdminApi } from '../mocks/course-admin-api';
import { fakeAdmin, fakeTeacher } from '../mocks/data';

// T015/T017 (P4): el profesorado gestiona el alumnado de su curso. Datos inventados.
const myCourse = (roles: MyCourse['roles'], id = COURSE_ID, name = '1º DAW'): MyCourse => ({
  id,
  name,
  academicYear: '2026-2027',
  roles,
  delegatesCanPublish: false,
  delegateSubjects: [],
});

function openCourse(
  path: string,
  courses: MyCourse[] = [myCourse(['teacher', 'tutor'])],
  options?: Parameters<typeof mockCourseAdminApi>[0],
) {
  signInAs(fakeTeacher, courses);
  const api = mockCourseAdminApi(options);
  const view = renderApp(path);
  return { ...view, api, user: userEvent.setup() };
}

describe('parseEmails', () => {
  it('saca los correos de una lista pegada, sin repetidos y en minúsculas', () => {
    expect(
      parseEmails(
        ' Ana@ALU.edu.gva.es\nbea@alu.edu.gva.es; ana@alu.edu.gva.es,\t<carla@alu.edu.gva.es> ',
      ),
    ).toEqual(['ana@alu.edu.gva.es', 'bea@alu.edu.gva.es', 'carla@alu.edu.gva.es']);
    expect(parseEmails('   \n ')).toEqual([]);
  });
});

describe('mis cursos', () => {
  it('con varios cursos, deja elegir', async () => {
    const { user, router, container } = openCourse('/mi-curso', [
      myCourse(['teacher']),
      myCourse(['tutor'], '665f0000000000000000c002', '2º DAW'),
      // Alumno en otro curso: no se gestiona desde aquí.
      myCourse(['student'], '665f0000000000000000c003', '1º SMR'),
    ]);
    await screen.findByRole('heading', { level: 1, name: 'Mi alumnado' });
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['1º DAW', '2º DAW']);
    expect(screen.queryByRole('heading', { name: /SMR/ })).toBeNull();
    expect(screen.getByText('2026-2027 · Tutoría')).toBeInTheDocument();
    // Se invita donde se imparte clase y donde se es tutor, aunque no se dé ninguna asignatura.
    expect(screen.getByRole('link', { name: 'Invitar alumnos 1º DAW' })).toHaveAttribute(
      'href',
      `/mi-curso/${COURSE_ID}/admitir`,
    );
    expect(screen.getByRole('link', { name: 'Invitar alumnos 2º DAW' })).toHaveAttribute(
      'href',
      '/mi-curso/665f0000000000000000c002/admitir',
    );
    expect(screen.getByRole('link', { name: 'Ver alumnado 2º DAW' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole('link', { name: 'Ver alumnado 1º DAW' }));
    await screen.findByRole('heading', { level: 1, name: 'Alumnado de 1º DAW' });
    expect(router.state.location.pathname).toBe(`/mi-curso/${COURSE_ID}`);
  });

  it('con un solo curso, entra directamente', async () => {
    const { router } = openCourse('/mi-curso');
    await screen.findByRole('heading', { level: 1, name: 'Alumnado de 1º DAW' });
    expect(router.state.location.pathname).toBe(`/mi-curso/${COURSE_ID}`);
  });

  it('sin cursos, explica quién los asigna', async () => {
    openCourse('/mi-curso', []);
    expect(await screen.findByText(/La jefatura de estudios te asigna/)).toBeInTheDocument();
  });

  it('un curso que no es suyo no se puede abrir', async () => {
    openCourse('/mi-curso/665f0000000000000000c999');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'No encontramos ese curso entre los tuyos',
      }),
    ).toBeInTheDocument();
  });
});

describe('alumnado del curso', () => {
  it('lista el alumnado y pasa axe', async () => {
    const { container } = openCourse(`/mi-curso/${COURSE_ID}`);
    const list = await screen.findByRole('list', { name: 'Alumnado' });
    expect(
      within(list)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Ana Activa Prueba', 'Bruno Invitado Prueba', 'Carla Activa Prueba']);
    expect(
      within(list).getByRole('button', { name: 'Reenviar la invitación a Bruno Invitado Prueba' }),
    ).toBeInTheDocument();
    await screen.findByRole('heading', { level: 2, name: 'Delegado y subdelegado' });
    // Resumen en cifras y estado de cada uno, con texto (el color solo acompaña).
    const summary = screen.getByRole('list', { name: 'Resumen del alumnado' });
    expect(
      within(summary)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['3 alumnos', '2 con la cuenta activa', '1 invitación pendiente']);
    expect(within(list).getAllByText('Cuenta activa')).toHaveLength(2);
    expect(within(list).getByText('Invitación pendiente')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Invitar alumnos' })).toHaveAttribute(
      'href',
      `/mi-curso/${COURSE_ID}/admitir`,
    );
    await expectNoA11yViolations(container);
  });

  it('sin alumnado, invita a empezar con un botón bien visible', async () => {
    const { api, container } = openCourse(`/mi-curso/${COURSE_ID}`);
    api.students.length = 0;
    expect(await screen.findByText('Todavía no hay nadie en este curso')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Alumnado' })).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Invitar alumnos' })).toHaveLength(1);
    await expectNoA11yViolations(container);
  });

  it('cambia el nombre provisional por el real', async () => {
    const { user, api, container } = openCourse(`/mi-curso/${COURSE_ID}`);
    const list = await screen.findByRole('list', { name: 'Alumnado' });
    await user.click(
      within(list).getByRole('button', { name: 'Cambiar nombre Bruno Invitado Prueba' }),
    );
    const form = screen.getByRole('form', { name: 'Cambiar el nombre de Bruno Invitado Prueba' });
    const input = within(form).getByLabelText(/Nombre y apellidos/);
    // El foco se pone en un efecto tras pintar el formulario: a veces llega un instante después.
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    await expectNoA11yViolations(container);

    await user.clear(input);
    await user.click(within(form).getByRole('button', { name: 'Guardar el nombre' }));
    expect(input).toHaveAccessibleDescription(/Escribe el nombre/);

    await user.type(input, 'Bruno Martínez Soler');
    await user.click(within(form).getByRole('button', { name: 'Guardar el nombre' }));
    expect(
      await within(list).findByRole('heading', { name: 'Bruno Martínez Soler' }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(list).getByRole('button', { name: 'Cambiar nombre Bruno Martínez Soler' }),
      ).toHaveFocus();
    });
    expect(api.requests.find((c) => c.method === 'PATCH')?.body).toEqual({
      name: 'Bruno Martínez Soler',
    });
  });

  it('retira a un alumno con confirmación y se puede deshacer', async () => {
    const { api, user, container } = openCourse(`/mi-curso/${COURSE_ID}`);
    await user.click(
      await screen.findByRole('button', { name: 'Retirar del curso Bruno Invitado Prueba' }),
    );
    const dialog = await screen.findByRole('dialog', { name: '¿Retirar a Bruno Invitado Prueba?' });
    expect(dialog).toHaveTextContent('Dejará de ver el calendario de 1º DAW');
    await expectNoA11yViolations(container);
    await user.click(within(dialog).getByRole('button', { name: 'Sí, retirar' }));

    expect(await screen.findByText('Bruno Invitado Prueba ya no está en el curso.')).toBeVisible();
    await waitFor(() => {
      expect(screen.queryByRole('heading', { level: 3, name: 'Bruno Invitado Prueba' })).toBeNull();
    });

    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(
      await screen.findByText('Bruno Invitado Prueba vuelve a estar en el curso.'),
    ).toBeVisible();
    expect(api.requests.filter((r) => r.method !== 'GET')).toEqual([
      {
        method: 'DELETE',
        path: `/courses/${COURSE_ID}/students/665f0000000000000000d002`,
        body: null,
      },
      {
        method: 'POST',
        path: `/courses/${COURSE_ID}/students`,
        body: {
          emails: ['bruno.invitado@alu.edu.gva.es'],
          locale: 'es',
          subjectIds: ['665f0000000000000000b001'],
        },
      },
    ]);
  });

  it('"Cancelar" no retira a nadie', async () => {
    const { api, user } = openCourse(`/mi-curso/${COURSE_ID}`);
    await user.click(
      await screen.findByRole('button', { name: 'Retirar del curso Ana Activa Prueba' }),
    );
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(api.requests.filter((r) => r.method === 'DELETE')).toEqual([]);
  });

  it('el aviso de retirada desaparece a los 10 segundos', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { user } = openCourse(`/mi-curso/${COURSE_ID}`);
      await user.click(
        await screen.findByRole('button', { name: 'Retirar del curso Ana Activa Prueba' }),
      );
      await user.click(await screen.findByRole('button', { name: 'Sí, retirar' }));
      await screen.findByText('Ana Activa Prueba ya no está en el curso.');
      const elapsed = await advanceUntil(
        () => screen.queryByText('Ana Activa Prueba ya no está en el curso.') === null,
      );
      expect(elapsed).toBeGreaterThanOrEqual(10_000);
      expect(elapsed).toBeLessThanOrEqual(12_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reenvía la invitación y, sin correo, da el enlace', async () => {
    const { user } = openCourse(`/mi-curso/${COURSE_ID}`, undefined, { mailWorks: false });
    await user.click(await screen.findByRole('button', { name: /^Reenviar la invitación/ }));
    expect(await screen.findByLabelText('Enlace de invitación')).toHaveValue(
      'https://calendario.example.test/activar#enlace-alumno',
    );
  });

  it('«Obtener el enlace» da el enlace sin enviar correo, aunque el correo funcione', async () => {
    const { user, api } = openCourse(`/mi-curso/${COURSE_ID}`);
    await user.click(await screen.findByRole('button', { name: /^Obtener el enlace/ }));
    expect(await screen.findByLabelText('Enlace de invitación')).toHaveValue(
      'https://calendario.example.test/activar#enlace-alumno',
    );
    expect(api.requests.find((r) => r.path.includes('/resend'))).toMatchObject({
      body: { deliver: 'link' },
    });
  });

  it('un tutor sin asignaturas en el curso lo gestiona entero', async () => {
    const { container } = openCourse(`/mi-curso/${COURSE_ID}`, [myCourse(['tutor'])]);
    const list = await screen.findByRole('list', { name: 'Alumnado' });
    expect(screen.getByRole('link', { name: 'Invitar alumnos' })).toHaveAttribute(
      'href',
      `/mi-curso/${COURSE_ID}/admitir`,
    );
    expect(
      within(list).getByRole('button', { name: 'Reenviar la invitación a Bruno Invitado Prueba' }),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole('button', { name: 'Cambiar nombre Ana Activa Prueba' }),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole('button', { name: 'Retirar del curso Ana Activa Prueba' }),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText('Delegado o delegada')).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', {
        name: 'El delegado y el subdelegado pueden poner exámenes y entregas',
      }),
    ).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('quien imparte sin ser tutor no nombra delegados', async () => {
    openCourse(`/mi-curso/${COURSE_ID}`, [myCourse(['teacher'])]);
    await screen.findByRole('list', { name: 'Alumnado' });
    expect(screen.getByRole('link', { name: 'Invitar alumnos' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Delegado y subdelegado' })).toBeNull();
  });
});

describe('delegados', () => {
  it('el tutor nombra delegado y subdelegado entre quienes tienen la cuenta activa', async () => {
    const { api, user } = openCourse(`/mi-curso/${COURSE_ID}`);
    const delegate = await screen.findByLabelText('Delegado o delegada');
    expect(delegate).toHaveValue('665f0000000000000000d001');
    const sub = screen.getByLabelText('Subdelegado o subdelegada');
    // Bruno aún no ha activado su cuenta.
    expect(within(sub).queryByRole('option', { name: 'Bruno Invitado Prueba' })).toBeNull();

    await user.selectOptions(sub, 'Ana Activa Prueba');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(sub).toHaveAccessibleDescription(
      'El delegado y el subdelegado tienen que ser personas distintas.',
    );
    expect(sub).toBeInvalid();

    await user.selectOptions(sub, 'Carla Activa Prueba');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Delegados guardados.')).toBeInTheDocument();
    expect(api.requests.find((r) => r.method === 'PUT')?.body).toEqual({
      delegateId: '665f0000000000000000d001',
      subdelegateId: '665f0000000000000000d003',
    });

    await user.selectOptions(delegate, 'Nadie');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => {
      expect(api.requests.filter((r) => r.method === 'PUT').at(-1)?.body).toEqual({
        delegateId: null,
        subdelegateId: '665f0000000000000000d003',
      });
    });
  });
});

describe('qué puede publicar el delegado', () => {
  const PERMISSION = 'El delegado y el subdelegado pueden poner exámenes y entregas';

  it('el tutor da el permiso para todo el curso, sin elegir asignaturas', async () => {
    const { api, user } = openCourse(`/mi-curso/${COURSE_ID}`);
    const box = await screen.findByRole('checkbox', { name: PERMISSION });
    // Un único permiso: no aparece ninguna asignatura.
    expect(screen.queryByRole('checkbox', { name: /Programación|Bases de Datos/ })).toBeNull();
    expect(box).not.toBeChecked();
    await user.click(box);
    await waitFor(() => {
      expect(api.requests.find((r) => r.path.includes('/delegates-publish'))).toMatchObject({
        method: 'PUT',
        path: `/courses/${COURSE_ID}/delegates-publish`,
      });
    });
  });

  it('si ya lo tiene, aparece marcado y lo quita', async () => {
    const course = { ...myCourse(['teacher', 'tutor']), delegatesCanPublish: true };
    const { api, user } = openCourse(`/mi-curso/${COURSE_ID}`, [course]);
    const box = await screen.findByRole('checkbox', { name: PERMISSION });
    expect(box).toBeChecked();
    await user.click(box);
    await waitFor(() => {
      expect(api.requests.find((r) => r.path.includes('/delegates-publish'))).toMatchObject({
        method: 'DELETE',
      });
    });
  });

  it('quien imparte en el curso sin ser su tutor no lo ve', async () => {
    openCourse(`/mi-curso/${COURSE_ID}`, [myCourse(['teacher'])]);
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('checkbox', { name: PERMISSION })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Qué puede publicar el delegado' })).toBeNull();
  });
});

describe('admitir alumnos', () => {
  it('pega una lista, elige asignaturas y muestra el informe correo a correo', async () => {
    const { api, user, container } = openCourse(`/mi-curso/${COURSE_ID}`);
    await user.click(await screen.findByRole('link', { name: 'Invitar alumnos' }));
    await screen.findByRole('heading', { level: 1, name: 'Invitar alumnos' });
    await expectNoA11yViolations(container);

    const box = screen.getByLabelText('Correos del alumnado');
    await user.click(box);
    await user.paste(
      'nuevo.uno@alu.edu.gva.es\nNuevo.Dos@alu.edu.gva.es, alguien@gmail.com; ana.activa@alu.edu.gva.es',
    );
    expect(box).toHaveAccessibleDescription(/4 correos detectados\./);

    await user.click(screen.getByRole('radio', { name: 'Solo algunas' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Programación' }));
    await user.selectOptions(screen.getByLabelText('Idioma de la invitación'), 'ca-valencia');
    await user.click(screen.getByRole('button', { name: 'Invitar 4 alumnos' }));

    const summary = await screen.findByRole('status');
    expect(summary).toHaveTextContent('2 alumnos nuevos invitados.');
    expect(summary).toHaveTextContent('1 ya estaba en el curso.');
    expect(summary).toHaveTextContent('1 correo rechazado: revisa el detalle.');
    // Los rechazados salen primero, con el motivo.
    const items = [...container.querySelectorAll('.admission-report__item')];
    expect(items[0]).toHaveTextContent(
      'alguien@gmail.comRechazado: no es un correo @alu.edu.gva.es',
    );
    expect(box).toHaveValue('');
    await expectNoA11yViolations(container);

    expect(api.requests.find((r) => r.method === 'POST')?.body).toEqual({
      emails: [
        'nuevo.uno@alu.edu.gva.es',
        'nuevo.dos@alu.edu.gva.es',
        'alguien@gmail.com',
        'ana.activa@alu.edu.gva.es',
      ],
      locale: 'ca-valencia',
      subjectIds: [fakeSubjects[1]?.id],
    });
  });

  it('sin correo, cada invitación nueva trae su enlace', async () => {
    const { user } = openCourse(`/mi-curso/${COURSE_ID}/admitir`, undefined, { mailWorks: false });
    await user.click(await screen.findByLabelText('Correos del alumnado'));
    await user.paste('nuevo.uno@alu.edu.gva.es');
    await user.click(screen.getByRole('button', { name: 'Invitar 1 alumno' }));
    expect(await screen.findByLabelText('Enlace de invitación')).toHaveValue(
      'https://calendario.example.test/activar#enlace-alumno',
    );
    expect(screen.getByText('Invitado, pero el correo no salió')).toBeInTheDocument();
  });

  it('comprueba la lista antes de enviar', async () => {
    const { api, user } = openCourse(`/mi-curso/${COURSE_ID}/admitir`);
    await screen.findByRole('heading', { level: 1, name: 'Invitar alumnos' });
    await user.click(screen.getByRole('button', { name: 'Invitar 0 alumnos' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Pega al menos un correo.');

    await user.click(screen.getByLabelText('Correos del alumnado'));
    await user.paste(
      Array.from({ length: 101 }, (_, i) => `a${String(i)}@alu.edu.gva.es`).join('\n'),
    );
    await user.click(screen.getByRole('button', { name: 'Invitar 101 alumnos' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Has pegado 101 correos. El máximo es 100');

    await user.clear(screen.getByLabelText('Correos del alumnado'));
    await user.click(screen.getByLabelText('Correos del alumnado'));
    await user.paste('uno@alu.edu.gva.es');
    await user.click(screen.getByRole('radio', { name: 'Solo algunas' }));
    await user.click(screen.getByRole('button', { name: 'Invitar 1 alumno' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Marca al menos una asignatura');
    expect(api.requests.filter((r) => r.method === 'POST')).toEqual([]);
  });

  it('quien solo es tutor también admite alumnos', async () => {
    const { api, user } = openCourse(`/mi-curso/${COURSE_ID}/admitir`, [myCourse(['tutor'])]);
    await screen.findByRole('heading', { level: 1, name: 'Invitar alumnos' });
    await user.click(screen.getByLabelText('Correos del alumnado'));
    await user.paste('nuevo.uno@alu.edu.gva.es');
    await user.click(screen.getByRole('button', { name: 'Invitar 1 alumno' }));
    expect(await screen.findByRole('status')).toHaveTextContent('1 alumno nuevo invitado.');
    expect(api.requests.find((r) => r.method === 'POST')?.body).toMatchObject({
      emails: ['nuevo.uno@alu.edu.gva.es'],
    });
  });
});

describe('la administración gestiona el alumnado de cualquier curso', () => {
  it('entra desde el panel, admite alumnos y no nombra delegados', async () => {
    signInAs(fakeAdmin);
    const api = mockCourseAdminApi();
    const { container, router } = renderApp(`/admin/alumnado/${COURSE_ID}`);
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { level: 1, name: /1º DAW/ })).toBeVisible();
    expect(await screen.findByRole('heading', { name: 'Ana Activa Prueba' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Volver a los cursos' })).toHaveAttribute(
      'href',
      '/admin/alumnado',
    );
    // Delegado y subdelegado los nombra el tutor, no la administración.
    expect(screen.queryByRole('button', { name: /delegad/i })).toBeNull();
    await expectNoA11yViolations(container);

    await user.click(screen.getByRole('link', { name: 'Invitar alumnos' }));
    await screen.findByRole('heading', { level: 1, name: 'Invitar alumnos' });
    expect(router.state.location.pathname).toBe(`/admin/alumnado/${COURSE_ID}/invitar`);
    const box = screen.getByLabelText('Correos del alumnado');
    await user.click(box);
    await user.paste('companero.prueba@alu.edu.gva.es');
    await user.click(screen.getByRole('button', { name: 'Invitar 1 alumno' }));
    await screen.findByRole('status');
    expect(api.requests.filter((r) => r.method === 'POST').map((r) => r.path)).toEqual([
      `/courses/${COURSE_ID}/students`,
    ]);
  });

  it('las direcciones antiguas del panel llevan a las nuevas', async () => {
    signInAs(fakeAdmin);
    mockCourseAdminApi();
    const { router } = renderApp(`/admin/cursos/${COURSE_ID}/alumnado/admitir`);
    await screen.findByRole('heading', { level: 1, name: 'Invitar alumnos' });
    expect(router.state.location.pathname).toBe(`/admin/alumnado/${COURSE_ID}/invitar`);
  });
});
