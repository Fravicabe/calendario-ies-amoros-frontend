import { http, HttpResponse } from 'msw';
import type { Schemas } from '../../src/api/client';
import { fakeCourse, fakeTeacher } from './data';
import { server } from './server';

type Item = Schemas['LegacyItem'];
type Me = Schemas['LegacyMe'];
type Request_ = Schemas['LegacyRequest'];
type Loan = Schemas['LegacyLoan'];

// Datos inventados para Legado.
export const LEGACY_SUBJECT = {
  id: '665f0000000000000000b101',
  name: 'IPE II',
  academicYear: '2026-2027',
  courseIds: [fakeCourse.id],
  teacherIds: [fakeTeacher.id],
};

export function fakeItem(overrides: Partial<Item> = {}): Item {
  return {
    id: '665f0000000000000000e001',
    name: 'Libro de IPE II',
    description: 'Con algunas notas a lápiz.',
    kind: 'loan',
    condition: 'good',
    subjectName: 'IPE II',
    relatedCourses: [{ id: fakeCourse.id, name: fakeCourse.name }],
    promotion: { courseName: '2º DAW', academicYear: '2025-2026' },
    status: 'available',
    location: 'Biblioteca',
    photoIds: [],
    mine: false,
    canManage: false,
    createdAt: '2026-11-02T10:00:00.000Z',
    ...overrides,
  };
}

export const LEGACY_STUDENT_2 = { id: '665f0000000000000000a0b2', name: 'Alumno Dos Prueba' };

export function fakeRequest(overrides: Partial<Request_> = {}): Request_ {
  return {
    id: '665f0000000000000000d001',
    item: { id: '665f0000000000000000e001', name: 'Libro de IPE II', kind: 'loan' },
    status: 'pending',
    reason: 'Empiezo 2º DAW',
    createdAt: '2026-11-03T10:00:00.000Z',
    position: 1,
    ...overrides,
  };
}

export function fakeLoan(overrides: Partial<Loan> = {}): Loan {
  return {
    id: '665f0000000000000000a901',
    item: { id: '665f0000000000000000e001', name: 'Libro de IPE II', kind: 'loan' },
    kind: 'loan',
    handedAt: '2026-11-04T10:00:00.000Z',
    dueDate: '2027-06-30',
    overdue: false,
    returnedAt: null,
    returnCondition: null,
    note: null,
    ...overrides,
  };
}

export function fakeMe(overrides: Partial<Me> = {}): Me {
  return {
    items: [],
    requests: [],
    loans: [],
    activeLoans: 0,
    maxActiveLoans: 3,
    pendingRequests: 0,
    maxPendingRequests: 3,
    overdue: false,
    remindReturns: false,
    ...overrides,
  };
}

export interface LegacyExtras {
  me?: Me;
  queue?: Request_[];
  loans?: Loan[];
}

export interface LegacyCall {
  method: string;
  path: string;
  search: string;
  body: unknown;
  contentType: string | null;
}

/** API de Legado en memoria: guarda las llamadas para comprobar qué se envió. */
export function mockLegacyApi(initial: Item[] = [fakeItem()], extras: LegacyExtras = {}) {
  const items = initial.map((item) => ({ ...item }));
  const me = extras.me ?? fakeMe();
  const queue = extras.queue ?? [];
  const loans = extras.loans ?? [];
  const calls: LegacyCall[] = [];
  let photoSeq = 0;

  const record = async (request: Request) => {
    const url = new URL(request.url);
    const contentType = request.headers.get('content-type');
    let body: unknown = null;
    if (contentType?.startsWith('application/json'))
      body = (await request.clone().json()) as unknown;
    else if (contentType?.startsWith('image/'))
      body = (await request.clone().arrayBuffer()).byteLength;
    calls.push({
      method: request.method,
      path: url.pathname.replace('/api/v1', ''),
      search: url.search,
      body,
      contentType,
    });
  };
  const find = (id: unknown) => items.find((item) => item.id === id);
  const notFound = () =>
    HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'No existe' } }, { status: 404 });
  const update = (id: unknown, change: Partial<Item>) => {
    const item = find(id);
    if (!item) return notFound();
    Object.assign(item, change);
    return HttpResponse.json(item);
  };

  server.use(
    http.get('/api/v1/subjects', () =>
      HttpResponse.json({ items: [LEGACY_SUBJECT], nextCursor: null }),
    ),
    http.get('/api/v1/legacy/items', async ({ request }) => {
      await record(request);
      const query = new URL(request.url).searchParams;
      const status = query.get('status');
      const q = query.get('q')?.toLowerCase();
      const list = items.filter(
        (item) =>
          (query.get('mine') === 'true' ? item.mine : true) &&
          (status ? item.status === status : true) &&
          (q ? item.name.toLowerCase().includes(q) : true),
      );
      return HttpResponse.json({ items: list, nextCursor: null });
    }),
    http.get('/api/v1/legacy/items/:id', ({ params }) => {
      const item = find(params.id);
      return item ? HttpResponse.json(item) : notFound();
    }),
    http.post('/api/v1/legacy/items', async ({ request }) => {
      await record(request);
      const body = (await request.json()) as Schemas['CreateLegacyItemRequest'];
      const item = fakeItem({
        id: `665f0000000000000000e9${String(items.length).padStart(2, '0')}`,
        name: body.name,
        description: body.description,
        kind: body.kind,
        condition: body.condition,
        status: 'proposed',
        location: null,
        mine: true,
        promotion: { courseName: fakeCourse.name, academicYear: fakeCourse.academicYear },
      });
      items.push(item);
      return HttpResponse.json(item, { status: 201 });
    }),
    http.get('/api/v1/legacy/register/courses', () =>
      HttpResponse.json({
        items: [
          {
            id: fakeCourse.id,
            name: fakeCourse.name,
            academicYear: fakeCourse.academicYear,
            subjects: [{ id: LEGACY_SUBJECT.id, name: LEGACY_SUBJECT.name, color: 0 }],
          },
        ],
      }),
    ),
    http.get('/api/v1/legacy/register/courses/:id/students', () =>
      HttpResponse.json({ items: [LEGACY_STUDENT_2] }),
    ),
    http.post('/api/v1/legacy/items/register', async ({ request }) => {
      await record(request);
      const body = (await request.json()) as Schemas['RegisterLegacyItemRequest'];
      const item = fakeItem({
        id: `665f0000000000000000e9${String(items.length).padStart(2, '0')}`,
        name: body.name,
        description: body.description,
        kind: body.kind,
        condition: body.condition,
        status: 'available',
        location: body.location,
        canManage: true,
        promotion: body.donorId
          ? { courseName: fakeCourse.name, academicYear: fakeCourse.academicYear }
          : null,
        donor: body.donorId ? LEGACY_STUDENT_2 : null,
      });
      items.push(item);
      return HttpResponse.json(item, { status: 201 });
    }),
    http.put('/api/v1/legacy/items/:id/photos', async ({ request, params }) => {
      await record(request);
      const item = find(params.id);
      if (!item) return notFound();
      photoSeq += 1;
      item.photoIds = [
        ...item.photoIds,
        `665f0000000000000000f${String(photoSeq).padStart(3, '0')}`,
      ];
      return HttpResponse.json(item, { status: 201 });
    }),
    http.delete('/api/v1/legacy/items/:id/photos/:photoId', async ({ request, params }) => {
      await record(request);
      const item = find(params.id);
      if (!item) return notFound();
      item.photoIds = item.photoIds.filter((p) => p !== params.photoId);
      return HttpResponse.json(item);
    }),
    http.patch('/api/v1/legacy/items/:id', async ({ request, params }) => {
      await record(request);
      return update(params.id, (await request.json()) as Partial<Item>);
    }),
    http.post('/api/v1/legacy/items/:id/approve', async ({ request, params }) => {
      await record(request);
      const body = (await request.json()) as Schemas['ApproveLegacyItemRequest'];
      return update(params.id, { status: 'available', location: body.location });
    }),
    http.post('/api/v1/legacy/items/:id/reject', async ({ request, params }) => {
      await record(request);
      return update(params.id, { status: 'rejected', photoIds: [] });
    }),
    http.post('/api/v1/legacy/items/:id/retire', async ({ request, params }) => {
      await record(request);
      return update(params.id, { status: 'retired' });
    }),
    http.post('/api/v1/legacy/items/:id/withdraw', async ({ request, params }) => {
      await record(request);
      return update(params.id, { status: 'withdrawn', photoIds: [] });
    }),
    http.get('/api/v1/legacy/me', () => HttpResponse.json(me)),
    http.post('/api/v1/legacy/items/:id/requests', async ({ request, params }) => {
      await record(request);
      const item = find(params.id);
      if (!item) return notFound();
      const body = (await request.json()) as { reason: string };
      const created = fakeRequest({
        id: `665f0000000000000000d9${String(me.requests.length).padStart(2, '0')}`,
        item: { id: item.id, name: item.name, kind: item.kind },
        reason: body.reason,
        position: 2,
      });
      me.requests.push(created);
      me.pendingRequests += 1;
      return HttpResponse.json(created, { status: 201 });
    }),
    http.delete('/api/v1/legacy/requests/:id', async ({ request, params }) => {
      await record(request);
      me.requests = me.requests.filter((r) => r.id !== params.id);
      me.pendingRequests = me.requests.length;
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('/api/v1/legacy/items/:id/requests', () => HttpResponse.json({ items: queue })),
    http.post('/api/v1/legacy/items/:id/handover', async ({ request, params }) => {
      await record(request);
      const item = find(params.id);
      if (!item) return notFound();
      const body = (await request.json()) as { requestId: string; dueDate?: string };
      item.status = item.kind === 'loan' ? 'lent' : 'given';
      const loan = fakeLoan({
        item: { id: item.id, name: item.name, kind: item.kind },
        kind: item.kind,
        dueDate: item.kind === 'loan' ? (body.dueDate ?? '2027-06-30') : null,
      });
      loans.push(loan);
      return HttpResponse.json(loan, { status: 201 });
    }),
    http.post('/api/v1/legacy/loans/:id/return', async ({ request, params }) => {
      await record(request);
      const loan = loans.find((l) => l.id === params.id);
      if (!loan) return notFound();
      const body = (await request.json()) as { condition: 'ok' | 'damaged' };
      loan.returnedAt = '2026-12-08T10:00:00.000Z';
      loan.returnCondition = body.condition;
      const item = find(loan.item.id);
      if (item) item.status = body.condition === 'ok' ? 'available' : 'retired';
      return HttpResponse.json(loan);
    }),
    http.get('/api/v1/legacy/loans', ({ request }) => {
      const status = new URL(request.url).searchParams.get('status');
      const open = loans.filter((l) => !l.returnedAt);
      return HttpResponse.json({
        items: status === 'overdue' ? open.filter((l) => l.overdue) : open,
      });
    }),
    http.get('/api/v1/legacy/students/:id/history', ({ params }) =>
      params.id === LEGACY_STUDENT_2.id
        ? HttpResponse.json({
            student: LEGACY_STUDENT_2,
            items: [],
            requests: [
              fakeRequest({ student: LEGACY_STUDENT_2, status: 'fulfilled', position: null }),
            ],
            loans: loans.filter((l) => l.student?.id === LEGACY_STUDENT_2.id),
          })
        : notFound(),
    ),
  );
  return { items, calls, me, loans };
}
