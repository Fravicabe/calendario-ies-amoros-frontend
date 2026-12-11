import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../helpers/axe';
import { renderApp, signInAs } from '../helpers/render-app';
import { mockAdminApi } from '../mocks/admin-api';
import { fakeAdmin, fakeCourse, fakeStudent, fakeTeacher } from '../mocks/data';
import {
  fakeItem,
  fakeLoan,
  fakeMe,
  fakeRequest,
  LEGACY_STUDENT_2,
  LEGACY_SUBJECT,
  mockLegacyApi,
} from '../mocks/legacy-api';
import { server } from '../mocks/server';
import type * as ResizeModule from '../../src/features/legacy/resize-image';
import { addDays, todayIso } from '../../src/features/calendar/dates';

// jsdom no tiene canvas: la reducción de fotos se prueba aparte (legacy-image.test.ts).
vi.mock('../../src/features/legacy/resize-image', async (importOriginal) => {
  const actual = await importOriginal<typeof ResizeModule>();
  return {
    ...actual,
    resizeImage: vi.fn((file: File) =>
      Promise.resolve(new Blob([`reducida:${file.name}`], { type: 'image/jpeg' })),
    ),
  };
});

let previews = 0;
const revoke = vi.fn();
beforeEach(() => {
  previews = 0;
  URL.createObjectURL = vi.fn(() => {
    previews += 1;
    return `blob:vista-${String(previews)}`;
  });
  URL.revokeObjectURL = revoke;
});
afterEach(() => {
  vi.clearAllMocks();
});

const photo = (name: string) => new File(['foto'], name, { type: 'image/jpeg' });

describe('Legado: catálogo', () => {
  it('el alumnado ve lo disponible por cursos, busca por nombre y no ve el filtro de estado', async () => {
    const user = userEvent.setup();
    const { calls } = mockLegacyApi([
      fakeItem({ photoIds: ['665f0000000000000000f001'] }),
      fakeItem({ id: '665f0000000000000000e002', name: 'Calculadora', kind: 'gift' }),
    ]);
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/legado');

    const list = await screen.findByRole('group', { name: 'Objetos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(
      within(list).getByRole('button', { name: `${fakeCourse.name} 2 elementos` }),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(within(list).getByRole('link', { name: 'Libro de IPE II' })).toHaveAttribute(
      'href',
      '/legado/665f0000000000000000e001',
    );
    expect(within(list).getByRole('img', { name: 'Foto 1 de 1: Libro de IPE II' })).toHaveAttribute(
      'src',
      '/api/v1/legacy/photos/665f0000000000000000f001',
    );
    expect(within(list).getAllByText('Donado por 2º DAW, promoción 2025-2026')).toHaveLength(2);
    expect(screen.queryByLabelText('Estado')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Legado' })).toHaveAttribute('aria-current', 'page');
    await expectNoA11yViolations(container);

    await user.type(screen.getByLabelText('Buscar objetos'), 'calcu');
    expect(await screen.findByRole('link', { name: 'Calculadora' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Libro de IPE II' })).not.toBeInTheDocument();
    expect(calls.at(-1)?.search).toContain('status=available');
  });

  it('el profesorado filtra por estado, por ejemplo lo pendiente de aprobar', async () => {
    const user = userEvent.setup();
    const { calls } = mockLegacyApi([
      fakeItem(),
      fakeItem({ id: '665f0000000000000000e003', name: 'Apuntes', status: 'proposed' }),
    ]);
    signInAs(fakeTeacher, [{ ...fakeCourse, roles: ['teacher'] }]);
    renderApp('/legado');

    await screen.findByRole('link', { name: 'Libro de IPE II' });
    await user.selectOptions(screen.getByLabelText('Estado'), 'Pendiente de aprobar');
    expect(await screen.findByRole('link', { name: 'Apuntes' })).toBeInTheDocument();
    expect(screen.getByText('Pendiente de aprobar', { selector: 'p' })).toBeInTheDocument();
    expect(calls.at(-1)?.search).toContain('status=proposed');
    // El profesorado no dona: no tiene «Donar un objeto».
    expect(screen.queryByRole('link', { name: 'Donar un objeto' })).not.toBeInTheDocument();
  });

  it('un objeto de una asignatura común sale en cada curso; sin cursos, en «Otros»', async () => {
    mockLegacyApi([
      fakeItem({
        relatedCourses: [
          { id: fakeCourse.id, name: fakeCourse.name },
          { id: '665f00000000000000000c99', name: '1º SMR' },
        ],
      }),
      fakeItem({ id: '665f0000000000000000e004', name: 'Diccionario', relatedCourses: [] }),
    ]);
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado');

    const list = await screen.findByRole('group', { name: 'Objetos' });
    const headings = within(list).getAllByRole('heading', { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual([
      `${fakeCourse.name} 1 elemento`,
      '1º SMR 1 elemento',
      'Otros 1 elemento',
    ]);
    expect(within(list).getAllByRole('link', { name: 'Libro de IPE II' })).toHaveLength(2);
  });

  it('sin resultados lo dice', async () => {
    mockLegacyApi([]);
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado');
    expect(await screen.findByText('No hay objetos con estos filtros.')).toBeInTheDocument();
  });
});

describe('Legado: donar un objeto', () => {
  it('pide los datos obligatorios y la casilla de las fotos', async () => {
    const user = userEvent.setup();
    const { calls } = mockLegacyApi([]);
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/legado/nuevo');

    await user.click(await screen.findByRole('button', { name: 'Enviar la propuesta' }));
    expect(screen.getByLabelText(/Nombre del objeto/)).toHaveAccessibleDescription(
      /Escribe el nombre del objeto/,
    );
    expect(screen.getByLabelText(/Asignatura/)).toHaveAccessibleDescription('Elige la asignatura.');
    expect(screen.getByRole('checkbox', { name: /no sale ninguna persona/ })).toBeInvalid();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
    await expectNoA11yViolations(container);
  });

  it('envía la propuesta, sube las fotos reducidas y lleva al detalle', async () => {
    const user = userEvent.setup();
    const { calls } = mockLegacyApi([]);
    signInAs(fakeStudent, [fakeCourse]);
    const { router } = renderApp('/legado/nuevo');

    await user.type(await screen.findByLabelText(/Nombre del objeto/), 'Libro de IPE II');
    // Con un solo curso ya viene elegido.
    expect(screen.getByLabelText(/Tu curso/)).toHaveValue(fakeCourse.id);
    await user.selectOptions(await screen.findByLabelText(/Asignatura/), 'IPE II');
    await user.click(screen.getByRole('radio', { name: /Donación/ }));
    await user.selectOptions(screen.getByLabelText('Estado de conservación'), 'Usado');
    await user.upload(screen.getByLabelText('Fotos'), [photo('a.jpg'), photo('b.jpg')]);
    const previewsList = await screen.findByRole('list', { name: 'Fotos elegidas' });
    expect(within(previewsList).getAllByRole('img')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Quitar la foto 2' }));
    expect(within(previewsList).getAllByRole('img')).toHaveLength(1);
    expect(revoke).toHaveBeenCalledWith('blob:vista-2');
    await user.click(screen.getByRole('checkbox', { name: /no sale ninguna persona/ }));
    await user.click(screen.getByRole('button', { name: 'Enviar la propuesta' }));

    expect(await screen.findByText('Propuesta enviada')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Libro de IPE II' })).toBeInTheDocument();
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.body).toEqual({
      name: 'Libro de IPE II',
      description: '',
      kind: 'gift',
      condition: 'used',
      courseId: fakeCourse.id,
      subjectId: LEGACY_SUBJECT.id,
      noPeopleDeclared: true,
    });
    const uploads = calls.filter((c) => c.method === 'PUT');
    expect(uploads).toHaveLength(1);
    expect(uploads[0]?.contentType).toBe('image/jpeg');
    expect(uploads[0]?.body).toBe('reducida:a.jpg'.length);
    expect(router.state.location.pathname).toMatch(/^\/legado\/665f/);
    expect(screen.getByText('Pendiente de aprobar')).toBeInTheDocument();
  });

  it('avisa si una foto no se pudo subir', async () => {
    const user = userEvent.setup();
    mockLegacyApi([]);
    server.use(
      http.put('/api/v1/legacy/items/:id/photos', () =>
        HttpResponse.json(
          { error: { code: 'INVALID_IMAGE', message: 'No válida' } },
          { status: 400 },
        ),
      ),
    );
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado/nuevo');

    await user.type(await screen.findByLabelText(/Nombre del objeto/), 'Regla');
    await user.selectOptions(await screen.findByLabelText(/Asignatura/), 'IPE II');
    await user.upload(screen.getByLabelText('Fotos'), photo('a.jpg'));
    await screen.findByRole('list', { name: 'Fotos elegidas' });
    await user.click(screen.getByRole('checkbox', { name: /no sale ninguna persona/ }));
    await user.click(screen.getByRole('button', { name: 'Enviar la propuesta' }));
    expect(await screen.findByText(/No se ha podido subir 1 foto/)).toBeInTheDocument();
  });

  it('muestra el error del servidor si hay demasiadas propuestas', async () => {
    const user = userEvent.setup();
    mockLegacyApi([]);
    server.use(
      http.post('/api/v1/legacy/items', () =>
        HttpResponse.json(
          { error: { code: 'PROPOSAL_LIMIT', message: 'Límite' } },
          { status: 409 },
        ),
      ),
    );
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado/nuevo');
    await user.type(await screen.findByLabelText(/Nombre del objeto/), 'Regla');
    await user.selectOptions(await screen.findByLabelText(/Asignatura/), 'IPE II');
    await user.click(screen.getByRole('checkbox', { name: /no sale ninguna persona/ }));
    await user.click(screen.getByRole('button', { name: 'Enviar la propuesta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/5 propuestas pendientes/);
  });

  it('sin curso propio no se puede donar', async () => {
    mockLegacyApi([]);
    signInAs(fakeTeacher, [{ ...fakeCourse, roles: ['teacher'] }]);
    renderApp('/legado/nuevo');
    expect(await screen.findByText(/Solo el alumnado matriculado/)).toBeInTheDocument();
  });
});

describe('Legado: registrar un objeto entregado en persona', () => {
  it('la tutoría lo registra sin donante y queda disponible al momento', async () => {
    const user = userEvent.setup();
    const { calls } = mockLegacyApi([]);
    signInAs(fakeTeacher, [{ ...fakeCourse, roles: ['tutor'] }]);
    const { container } = renderApp('/legado/nuevo');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Registrar un objeto' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar objeto' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await user.click(await screen.findByRole('button', { name: 'Registrar el objeto' }));
    expect(screen.getByLabelText(/Lo donó/)).toHaveAccessibleDescription(
      /Elige quién lo ha donado/,
    );
    expect(screen.getByLabelText(/Dónde está/)).toBeInvalid();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
    await expectNoA11yViolations(container);

    await user.type(screen.getByLabelText(/Nombre del objeto/), 'Calculadora científica');
    await user.selectOptions(screen.getByLabelText(/Asignatura/), 'IPE II');
    await user.selectOptions(
      screen.getByLabelText(/Lo donó/),
      'Sin donante (no se sabe o lo da el centro)',
    );
    await user.type(screen.getByLabelText(/Dónde está/), 'Departamento de informática');
    await user.type(screen.getByLabelText(/Valor aproximado/), '12,50');
    await user.click(screen.getByRole('checkbox', { name: /no sale ninguna persona/ }));
    await user.click(screen.getByRole('button', { name: 'Registrar el objeto' }));

    expect(await screen.findByText('Objeto registrado')).toBeInTheDocument();
    expect(screen.getByText('Donado al centro')).toBeInTheDocument();
    expect(screen.getByText('Sin donante')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Calculadora científica',
      description: '',
      kind: 'loan',
      condition: 'good',
      courseId: fakeCourse.id,
      subjectId: LEGACY_SUBJECT.id,
      noPeopleDeclared: true,
      donorId: null,
      location: 'Departamento de informática',
      estimatedValueCents: 1250,
    });
  });

  it('a nombre de un alumno del curso', async () => {
    const user = userEvent.setup();
    const { calls } = mockLegacyApi([]);
    signInAs(fakeAdmin, []);
    renderApp('/legado/nuevo');

    await user.type(await screen.findByLabelText(/Nombre del objeto/), 'Libro de IPE II');
    await user.selectOptions(screen.getByLabelText(/^Curso/), fakeCourse.name);
    await user.selectOptions(screen.getByLabelText(/Asignatura/), 'IPE II');
    await user.selectOptions(await screen.findByLabelText(/Lo donó/), LEGACY_STUDENT_2.name);
    await user.type(screen.getByLabelText(/Dónde está/), 'Biblioteca');
    await user.click(screen.getByRole('checkbox', { name: /no sale ninguna persona/ }));
    await user.click(screen.getByRole('button', { name: 'Registrar el objeto' }));

    expect(await screen.findByText('Objeto registrado')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      donorId: LEGACY_STUDENT_2.id,
      location: 'Biblioteca',
    });
  });
});

describe('Legado: detalle y gestión', () => {
  it('quien gestiona recibe y aprueba con la ubicación y el valor', async () => {
    const user = userEvent.setup();
    const proposed = fakeItem({
      status: 'proposed',
      location: null,
      canManage: true,
      donor: { id: fakeStudent.id, name: fakeStudent.name },
      history: [
        {
          at: '2026-11-02T10:00:00.000Z',
          action: 'proposed',
          by: { id: fakeStudent.id, name: fakeStudent.name },
          note: null,
        },
      ],
    });
    const { calls } = mockLegacyApi([proposed]);
    signInAs(fakeTeacher, [{ ...fakeCourse, roles: ['tutor'] }]);
    const { container } = renderApp(`/legado/${proposed.id}`);

    expect(await screen.findByRole('heading', { name: 'Gestionar' })).toBeInTheDocument();
    expect(screen.getByText(fakeStudent.name, { selector: 'dd' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Historial' })).toBeInTheDocument();
    await expectNoA11yViolations(container);

    const form = within(screen.getByRole('form', { name: 'Recibir y aprobar' }));
    const approve = form.getByRole('button', { name: 'Aprobar' });
    await user.click(approve);
    expect(form.getByLabelText(/Dónde está/)).toHaveAccessibleDescription(
      /Escribe dónde se guarda/,
    );
    await user.type(form.getByLabelText(/Dónde está/), 'Biblioteca');
    await user.type(form.getByLabelText('Valor aproximado en euros'), '12,5');
    await user.click(approve);

    expect(await screen.findByText('Disponible')).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/approve'))?.body).toEqual({
      location: 'Biblioteca',
      estimatedValueCents: 1250,
    });
    // Ya disponible: se puede retirar, no aprobar.
    expect(screen.queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Retirar del catálogo' })).toBeInTheDocument();
  });

  it('rechazar pide un motivo', async () => {
    const user = userEvent.setup();
    const proposed = fakeItem({ status: 'proposed', canManage: true });
    const { calls } = mockLegacyApi([proposed]);
    signInAs(fakeAdmin);
    renderApp(`/legado/${proposed.id}`);

    const reject = await screen.findByRole('button', { name: 'Rechazar' });
    await user.click(reject);
    expect(screen.getByLabelText(/Motivo/)).toHaveAccessibleDescription(/Escribe el motivo/);
    await user.type(screen.getByLabelText(/Motivo/), 'Está muy roto');
    await user.click(reject);
    expect(await screen.findByText('Rechazado')).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/reject'))?.body).toEqual({
      reason: 'Está muy roto',
    });
  });

  it('corrige los datos', async () => {
    const user = userEvent.setup();
    const item = fakeItem({ canManage: true, estimatedValueCents: 2000 });
    const { calls } = mockLegacyApi([item]);
    signInAs(fakeAdmin);
    renderApp(`/legado/${item.id}`);

    await user.click(await screen.findByText('Corregir los datos'));
    const name = screen.getByLabelText(/Nombre del objeto/);
    await user.clear(name);
    await user.type(name, 'Libro de IPE II (2ª edición)');
    expect(screen.getByLabelText('Valor aproximado en euros')).toHaveValue('20,00');
    await user.click(screen.getByRole('button', { name: 'Guardar los cambios' }));
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      name: 'Libro de IPE II (2ª edición)',
      description: 'Con algunas notas a lápiz.',
      condition: 'good',
      location: 'Biblioteca',
      estimatedValueCents: 2000,
    });
  });

  it('el donante anula su propuesta tras confirmarlo', async () => {
    const user = userEvent.setup();
    const mine = fakeItem({
      status: 'proposed',
      mine: true,
      photoIds: ['665f0000000000000000f009'],
    });
    const { calls } = mockLegacyApi([mine]);
    signInAs(fakeStudent, [fakeCourse]);
    renderApp(`/legado/${mine.id}`);

    expect(await screen.findByRole('button', { name: 'Quitar la foto 1' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Gestionar' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Anular la propuesta' }));
    const dialog = await screen.findByRole('dialog', { name: '¿Anular la propuesta?' });
    await user.click(within(dialog).getByRole('button', { name: 'Anular la propuesta' }));
    expect(await screen.findByText('Anulado')).toBeInTheDocument();
    expect(calls.some((c) => c.path.endsWith('/withdraw'))).toBe(true);
    expect(screen.getByText('Sin fotos.')).toBeInTheDocument();
  });

  it('un objeto que no existe', async () => {
    mockLegacyApi([]);
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado/665f0000000000000000e0ff');
    expect(
      await screen.findByRole('heading', { name: 'No encontramos este objeto' }),
    ).toBeInTheDocument();
  });

  it('un objeto que nadie puede ver a medias: sin sesión de gestión no hay panel', async () => {
    mockLegacyApi([fakeItem({ status: 'lent' })]);
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado/665f0000000000000000e001');
    expect(await screen.findByText('Prestado', { selector: 'p' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Gestionar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Pedirlo' })).not.toBeInTheDocument();
  });
});

describe('Legado: responsables en Profesorado', () => {
  it('la jefatura nombra a un profesor responsable de Legado', async () => {
    const user = userEvent.setup();
    const api = mockAdminApi();
    signInAs({ ...fakeTeacher, headOfStudies: true });
    renderApp('/admin/profesorado');

    await user.click(
      await screen.findByRole('button', {
        name: 'Nombrar responsable de Legado a Pablo Bases Prueba',
      }),
    );
    expect(await screen.findByText('Responsable de Legado')).toBeInTheDocument();
    expect(api.requests.some((r) => r.method === 'PUT' && r.path.endsWith('/legacy-manager'))).toBe(
      true,
    );
  });
});

describe('Legado: pedir', () => {
  it('pide un objeto con un motivo, ve su puesto en la cola y puede cancelar', async () => {
    const user = userEvent.setup();
    const { calls } = mockLegacyApi();
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/legado/665f0000000000000000e001');

    const submit = await screen.findByRole('button', { name: 'Pedir' });
    expect(screen.getByText(/tendrás que devolverlo al acabar el curso/)).toBeInTheDocument();
    await user.click(submit);
    expect(screen.getByLabelText(/¿Para qué lo necesitas\?/)).toHaveAccessibleDescription(
      /Escribe para qué lo necesitas/,
    );
    await expectNoA11yViolations(container);
    await user.type(screen.getByLabelText(/¿Para qué lo necesitas\?/), 'No tengo el libro');
    await user.click(submit);

    expect(await screen.findByText('Puesto en la cola: 2')).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/requests'))?.body).toEqual({
      reason: 'No tengo el libro',
    });
    await user.click(screen.getByRole('button', { name: 'Cancelar la petición' }));
    expect(await screen.findByRole('button', { name: 'Pedir' })).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE' && c.path.startsWith('/legacy/requests/'))).toBe(
      true,
    );
  });

  it('con un préstamo vencido no deja pedir y explica por qué', async () => {
    mockLegacyApi([fakeItem()], { me: fakeMe({ overdue: true }) });
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado/665f0000000000000000e001');
    expect(await screen.findByText(/Tienes un préstamo vencido/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir' })).not.toBeInTheDocument();
  });

  it('con el máximo de préstamos no deja pedir otro préstamo', async () => {
    mockLegacyApi([fakeItem()], { me: fakeMe({ activeLoans: 3 }) });
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado/665f0000000000000000e001');
    expect(await screen.findByText(/Ya tienes 3 préstamos a la vez/)).toBeInTheDocument();
  });

  it('«Mis cosas»: peticiones con su puesto, préstamos y lo donado', async () => {
    const user = userEvent.setup();
    const { calls } = mockLegacyApi([], {
      me: fakeMe({
        requests: [fakeRequest({ position: 3 })],
        pendingRequests: 1,
        loans: [
          fakeLoan({
            item: { id: '665f0000000000000000e005', name: 'Diccionario', kind: 'loan' },
            dueDate: '2026-11-30',
            overdue: true,
          }),
        ],
        activeLoans: 1,
        overdue: true,
        items: [fakeItem({ mine: true, status: 'proposed', name: 'Mi calculadora' })],
      }),
    });
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/legado/mis-cosas');

    const requests = await screen.findByRole('list', { name: 'Lo que he pedido' });
    expect(within(requests).getByText('Puesto en la cola: 3')).toBeInTheDocument();
    const loans = screen.getByRole('list', { name: 'Lo que me han dejado' });
    expect(
      within(loans).getByText('Devolver antes del 30 de noviembre de 2026'),
    ).toBeInTheDocument();
    expect(within(loans).getByText('Vencido')).toBeInTheDocument();
    expect(screen.getByText('Tienes algo pendiente de devolver')).toBeInTheDocument();
    expect(
      screen.getByText(/Préstamos: 1 de 3\. Peticiones pendientes: 1 de 3\./),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Mi calculadora' })).toBeInTheDocument();
    await expectNoA11yViolations(container);

    await user.click(
      within(requests).getByRole('button', { name: 'Cancelar la petición Libro de IPE II' }),
    );
    expect(await screen.findByText('No tienes peticiones pendientes. Mira el')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(true);
  });
});

describe('Legado: entregar y recoger', () => {
  it('entrega a otra persona de la cola solo con motivo, y con fecha de devolución', async () => {
    const user = userEvent.setup();
    const item = fakeItem({ canManage: true });
    const { calls } = mockLegacyApi([item], {
      queue: [
        fakeRequest({ student: { id: fakeStudent.id, name: fakeStudent.name }, activeLoans: 0 }),
        fakeRequest({
          id: '665f0000000000000000d002',
          student: LEGACY_STUDENT_2,
          activeLoans: 1,
          position: 2,
        }),
      ],
    });
    signInAs(fakeTeacher, [{ ...fakeCourse, roles: ['tutor'] }]);
    const { container } = renderApp(`/legado/${item.id}`);

    const form = within(await screen.findByRole('form', { name: 'Entregar' }));
    expect(await form.findByRole('radio', { name: /1\. Alumna de Prueba/ })).toBeChecked();
    await expectNoA11yViolations(container);
    await user.click(form.getByRole('radio', { name: /2\. Alumno Dos Prueba/ }));
    await user.click(form.getByRole('button', { name: 'Prestar' }));
    expect(form.getByLabelText(/Motivo para saltarte la cola/)).toHaveAccessibleDescription(
      /Escribe por qué/,
    );
    await user.type(form.getByLabelText(/Motivo para saltarte la cola/), 'Repite curso');
    const due = form.getByLabelText('Fecha de devolución');
    // Desde hoy y como mucho dentro de un año (igual que el backend).
    const today = todayIso();
    expect(due).toHaveAttribute('min', today);
    expect(due).toHaveAttribute('max', addDays(today, 366));
    await user.type(due, '2027-06-15');
    await user.click(form.getByRole('button', { name: 'Prestar' }));

    expect(await screen.findByText('Prestado', { selector: 'p' })).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/handover'))?.body).toEqual({
      requestId: '665f0000000000000000d002',
      dueDate: '2027-06-15',
      skipReason: 'Repite curso',
    });
  });

  it('recoge un préstamo deteriorado', async () => {
    const user = userEvent.setup();
    const item = fakeItem({ canManage: true, status: 'lent' });
    const { calls } = mockLegacyApi([item], {
      loans: [fakeLoan({ student: LEGACY_STUDENT_2, overdue: true })],
    });
    signInAs(fakeAdmin);
    renderApp(`/legado/${item.id}`);

    const form = within(await screen.findByRole('form', { name: 'Recoger' }));
    expect(
      await form.findByText(/Prestado a Alumno Dos Prueba hasta el 30 de junio de 2027/),
    ).toBeInTheDocument();
    expect(form.getByText('Este préstamo está vencido.')).toBeInTheDocument();
    await user.click(form.getByRole('radio', { name: /Deteriorado/ }));
    await user.type(form.getByLabelText('Nota (opcional)'), 'Tapa rota');
    await user.click(form.getByRole('button', { name: 'Recoger' }));
    expect(await screen.findByText('Retirado', { selector: 'p' })).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/return'))?.body).toEqual({
      condition: 'damaged',
      note: 'Tapa rota',
    });
  });
});

describe('Legado: gestión', () => {
  it('lista lo pendiente que me toca, los vencidos y los préstamos en plazo', async () => {
    const user = userEvent.setup();
    mockLegacyApi(
      [
        fakeItem({
          id: '665f0000000000000000e010',
          name: 'Apuntes',
          status: 'proposed',
          canManage: true,
        }),
        fakeItem({ id: '665f0000000000000000e011', name: 'De otro curso', status: 'proposed' }),
      ],
      {
        loans: [
          fakeLoan({ student: LEGACY_STUDENT_2, overdue: true }),
          fakeLoan({
            id: '665f0000000000000000a902',
            item: { id: '665f0000000000000000e012', name: 'Regla', kind: 'loan' },
            student: { id: fakeStudent.id, name: fakeStudent.name },
          }),
        ],
      },
    );
    signInAs(fakeTeacher, [{ ...fakeCourse, roles: ['tutor'] }]);
    const { container } = renderApp('/legado/gestion');

    expect(
      await screen.findByRole('heading', { name: '1 pendiente de aprobar' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Apuntes' })).toBeInTheDocument();
    expect(screen.queryByText('De otro curso')).not.toBeInTheDocument();
    const overdue = await screen.findByRole('list', { name: 'Préstamos vencidos' });
    expect(within(overdue).getByRole('link', { name: 'Alumno Dos Prueba' })).toBeInTheDocument();
    const onTime = screen.getByRole('list', { name: 'Préstamos en plazo' });
    expect(within(onTime).getByRole('link', { name: 'Regla' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gestión' })).toHaveAttribute('aria-current', 'page');
    await expectNoA11yViolations(container);

    await user.click(within(overdue).getByRole('link', { name: 'Alumno Dos Prueba' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Historial de Alumno Dos Prueba' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Peticiones' })).toHaveTextContent('Entregado');
  });

  it('el alumnado no ve la pestaña de gestión', async () => {
    mockLegacyApi();
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/legado');
    await screen.findByRole('link', { name: 'Libro de IPE II' });
    expect(screen.queryByRole('link', { name: 'Gestión' })).not.toBeInTheDocument();
  });
});

describe('Legado: calendario, ranking y cifras', () => {
  it('el calendario del alumnado avisa de lo disponible y de devolver', async () => {
    mockLegacyApi([], { me: fakeMe({ remindReturns: true }) });
    server.use(
      http.get('/api/v1/legacy/summary', () =>
        HttpResponse.json({
          items: [
            { subjectName: 'IPE II', count: 2 },
            { subjectName: 'Programación', count: 1 },
          ],
        }),
      ),
    );
    signInAs(fakeStudent, [fakeCourse]);
    renderApp('/calendario');
    expect(await screen.findByText('Legado: toca devolver')).toBeInTheDocument();
    expect(
      await screen.findByText(
        /En Legado hay 2 objetos de IPE II, 1 objeto de Programación para tu curso\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver en Legado' })).toHaveAttribute(
      'href',
      `/legado?curso=${fakeCourse.id}`,
    );
  });

  it('el profesorado no ve esos avisos', async () => {
    mockLegacyApi([], { me: fakeMe({ remindReturns: true }) });
    signInAs(fakeTeacher, [{ ...fakeCourse, roles: ['teacher'] }]);
    renderApp('/calendario');
    await screen.findByRole('heading', { level: 1, name: 'Calendario' });
    expect(screen.queryByText('Legado: toca devolver')).not.toBeInTheDocument();
  });

  it('el catálogo muestra las 3 primeras promociones', async () => {
    mockLegacyApi();
    server.use(
      http.get('/api/v1/legacy/ranking', () =>
        HttpResponse.json({
          items: [
            { position: 1, courseName: '2º DAW', academicYear: '2025-2026', donated: 12 },
            { position: 2, courseName: '2º SMR', academicYear: '2025-2026', donated: 1 },
          ],
        }),
      ),
    );
    signInAs(fakeStudent, [fakeCourse]);
    const { container } = renderApp('/legado');
    const ranking = await screen.findByRole('region', { name: 'Promociones que más han donado' });
    const rows = within(ranking).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('2º DAW, promoción 2025-2026');
    expect(rows[0]).toHaveTextContent('12 objetos donados');
    expect(rows[1]).toHaveTextContent('1 objeto donado');
    await expectNoA11yViolations(container);
  });

  it('la gestión muestra las cifras con el ahorro en euros', async () => {
    mockLegacyApi([]);
    server.use(
      http.get('/api/v1/legacy/stats', () =>
        HttpResponse.json({
          donated: 20,
          available: 8,
          pendingApproval: 2,
          handedOver: 15,
          activeLoans: 9,
          overdueLoans: 1,
          savingsCents: 42000,
        }),
      ),
    );
    signInAs(fakeAdmin);
    renderApp('/legado/gestion');
    const figures = await screen.findByRole('region', { name: 'Cifras' });
    expect(within(figures).getByText('Ahorro estimado').nextSibling).toHaveTextContent('420');
    expect(within(figures).getByText('Donados').nextSibling).toHaveTextContent('20');
  });
});
