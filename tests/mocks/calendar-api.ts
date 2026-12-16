import { http, HttpResponse } from 'msw';
import type { Schemas } from '../../src/api/client';
import { fakeCourse, fakeTeacher } from './data';
import { officialDays } from './school-calendar-api';
import { server } from './server';

// Datos inventados para las pruebas del calendario. Hoy es el miércoles 9 de diciembre de 2026.
type Entry = Schemas['Entry'];

export const TODAY = '2026-12-09';
export const SUBJECT = { id: '665f0000000000000000b001', name: 'Programación' };
/** Asignatura del mismo curso que imparte otra persona. */
export const OTHER_SUBJECT = { id: '665f0000000000000000b002', name: 'Bases de datos' };

const base = {
  courseId: fakeCourse.id,
  authorId: fakeTeacher.id,
  visibility: 'course',
  hidden: false,
  canHide: false,
  done: false,
} as const;

export function fakeEntries(canEdit: boolean): Entry[] {
  return [
    {
      ...base,
      canEdit,
      id: '665f00000000000000e00001',
      type: 'exam',
      title: 'Examen tema 3',
      description: 'Entra todo el tema 3.',
      date: TODAY,
      endDate: TODAY,
      time: '09:30',
      subjectId: SUBJECT.id,
    },
    {
      ...base,
      canEdit,
      id: '665f00000000000000e00002',
      type: 'assignment',
      title: 'Práctica de formularios',
      date: '2026-12-10',
      endDate: '2026-12-10',
      subjectId: SUBJECT.id,
    },
    {
      ...base,
      canEdit,
      id: '665f00000000000000e00003',
      type: 'event',
      title: 'Charla de ciberseguridad',
      date: '2026-12-10',
      endDate: '2026-12-11',
    },
  ];
}

const error = (status: number, code: string, details?: unknown) =>
  HttpResponse.json({ error: { code, message: code, details } }, { status });

/**
 * API del calendario simulada: entradas en memoria, avisos 409 como el backend (fin de
 * semana y más de un examen el mismo día) y registro de las peticiones.
 */
export function mockCalendarApi(
  options: {
    canEdit?: boolean;
    extra?: Entry[];
    /** Más asignaturas del curso, que imparte otra persona. */
    subjects?: { id: string; name: string }[];
  } = {},
) {
  const extraSubjects = options.subjects ?? [];
  let entries = [...fakeEntries(options.canEdit ?? false), ...(options.extra ?? [])];
  const requests: { method: string; path: string; query: string; body: unknown }[] = [];
  let next = 10;

  const record = async (request: Request) => {
    const body: unknown = await request
      .clone()
      .json()
      .catch(() => null);
    const url = new URL(request.url);
    requests.push({
      method: request.method,
      path: url.pathname.replace('/api/v1', ''),
      query: url.search,
      body,
    });
    return body as Record<string, unknown> | null;
  };
  const clean = (body: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(body).filter(([key]) => !key.startsWith('confirm')));

  const warn = (body: Record<string, unknown>) => {
    const date = String(body.date);
    const weekday = new Date(`${date}T12:00:00`).getDay();
    if ((weekday === 0 || weekday === 6) && !body.confirmNonLective) {
      return error(409, 'NON_LECTIVE_DAY', { date, reason: 'weekend' });
    }
    const exams = entries.filter((e) => e.type === 'exam' && e.date === date).length;
    if (body.type === 'exam' && exams >= 1 && !body.confirmOverload) {
      return error(409, 'WORKLOAD_LIMIT_EXCEEDED', {
        overloads: [{ limit: 'maxExamsPerDay', max: 1, count: exams + 1, period: date }],
      });
    }
    return null;
  };

  // Como el servidor: sin mayúsculas ni tildes.
  const plain = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();

  server.use(
    http.get('/api/v1/calendar/search', async ({ request }) => {
      await record(request);
      const query = new URL(request.url).searchParams;
      const q = plain(query.get('q') ?? '');
      const courseId = query.get('courseId');
      const items = entries.filter(
        (e) => plain(e.title).includes(q) && (!courseId || e.courseId === courseId),
      );
      return HttpResponse.json({
        items,
        subjects: items.some((e) => e.subjectId) ? [{ ...SUBJECT, color: 0 }] : [],
      });
    }),
    http.get('/api/v1/calendar', async ({ request }) => {
      await record(request);
      const query = new URL(request.url).searchParams;
      const from = query.get('from') ?? '';
      const to = query.get('to') ?? '';
      const type = query.get('type');
      const items = entries.filter(
        (e) => e.date <= to && e.endDate >= from && (!type || e.type === type),
      );
      const subjectId = query.get('subjectId');
      const shown = items.filter((e) => !subjectId || e.subjectId === subjectId);
      return HttpResponse.json({
        from,
        to,
        items: shown,
        subjects: [
          { ...SUBJECT, color: 0 },
          { ...OTHER_SUBJECT, color: 1 },
          ...extraSubjects.map((subject, index) => ({ ...subject, color: index + 2 })),
        ].filter((s) => shown.some((e) => e.subjectId === s.id)),
      });
    }),
    http.get('/api/v1/school-calendar', ({ request }) => {
      const asked = new URL(request.url).searchParams.get('academicYear');
      if (asked !== '2026-2027') return error(404, 'SCHOOL_CALENDAR_NOT_FOUND');
      return HttpResponse.json({
        academicYear: '2026-2027',
        startDate: '2026-09-08',
        endDate: '2027-06-18',
        nonLectiveDays: officialDays(2026),
        canUndo: false,
      });
    }),
    // Todos los cursos del año, para la jefatura de estudios.
    http.get('/api/v1/courses', () =>
      HttpResponse.json({
        items: [
          { id: fakeCourse.id, name: fakeCourse.name, academicYear: '2026-2027' },
          { id: '665f0000000000000000c002', name: '1º SMR', academicYear: '2026-2027' },
        ],
        nextCursor: null,
      }),
    ),
    // Filtra por profesor como el servidor; el curso no se mira (sirve para cualquiera).
    http.get('/api/v1/subjects', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const teacherId = query.get('teacherId');
      return HttpResponse.json({
        items: [
          {
            ...SUBJECT,
            courseIds: [fakeCourse.id as string],
            teacherIds: [fakeTeacher.id as string],
          },
          {
            ...OTHER_SUBJECT,
            courseIds: [fakeCourse.id],
            teacherIds: ['665f0000000000000000a999'],
          },
          ...extraSubjects.map((subject) => ({
            ...subject,
            courseIds: [fakeCourse.id as string],
            teacherIds: ['665f0000000000000000a999'],
          })),
        ].filter((s) => !teacherId || s.teacherIds.includes(teacherId)),
        nextCursor: null,
      });
    }),
    http.post('/api/v1/entries', async ({ request }) => {
      const body = (await record(request)) ?? {};
      const warning = warn(body);
      if (warning) return warning;
      const { courseId: _course, ...shared } = base;
      const created: Entry = {
        // Las notas personales no van en ningún curso y solo las ve su autor.
        ...(body.type === 'personal_note' ? { ...shared, visibility: 'private' } : base),
        canEdit: true,
        id: `665f00000000000000e0${String(next++).padStart(4, '0')}`,
        endDate: String(body.endDate ?? body.date),
        ...(clean(body) as Pick<Entry, 'type' | 'title' | 'date'>),
      };
      entries = [...entries, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch('/api/v1/entries/:id', async ({ request, params }) => {
      const body = (await record(request)) ?? {};
      const found = entries.find((e) => e.id === params.id);
      if (!found) return error(404, 'NOT_FOUND');
      const updated = { ...found, ...clean(body) };
      updated.endDate = (body.endDate as string | null | undefined) ?? updated.date;
      entries = entries.map((e) => (e.id === found.id ? updated : e));
      return HttpResponse.json(updated);
    }),
    http.put('/api/v1/entries/:id/done', async ({ request, params }) => {
      await record(request);
      const found = entries.find((e) => e.id === params.id);
      if (!found) return error(404, 'NOT_FOUND');
      const marked = { ...found, done: true };
      entries = entries.map((e) => (e.id === found.id ? marked : e));
      return HttpResponse.json(marked);
    }),
    http.delete('/api/v1/entries/:id/done', async ({ request, params }) => {
      await record(request);
      const found = entries.find((e) => e.id === params.id);
      if (!found) return error(404, 'NOT_FOUND');
      const unmarked = { ...found, done: false };
      entries = entries.map((e) => (e.id === found.id ? unmarked : e));
      return HttpResponse.json(unmarked);
    }),
    http.delete('/api/v1/entries/:id', async ({ request, params }) => {
      await record(request);
      entries = entries.filter((e) => e.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('/api/v1/entries/:id/history', () =>
      HttpResponse.json({
        items: [
          {
            id: '665f0000000000000000f001',
            action: 'update',
            actor: { id: fakeTeacher.id, name: fakeTeacher.name },
            changes: [
              { field: 'type', from: 'assignment', to: 'exam' },
              { field: 'date', from: '2026-12-02', to: TODAY },
            ],
            at: '2026-12-01T09:00:00.000Z',
          },
        ],
        nextCursor: null,
      }),
    ),
  );
  return { requests };
}
