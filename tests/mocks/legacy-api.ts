import { http, HttpResponse } from 'msw';
import type { Schemas } from '../../src/api/client';
import { fakeCourse, fakeTeacher } from './data';
import { server } from './server';

type Item = Schemas['LegacyItem'];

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

export interface LegacyCall {
  method: string;
  path: string;
  search: string;
  body: unknown;
  contentType: string | null;
}

/** API de Legado en memoria: guarda las llamadas para comprobar qué se envió. */
export function mockLegacyApi(initial: Item[] = [fakeItem()]) {
  const items = initial.map((item) => ({ ...item }));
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
  );
  return { items, calls };
}
