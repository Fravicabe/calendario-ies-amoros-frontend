import { http, HttpResponse } from 'msw';
import type { Schemas } from '../../src/api/client';
import { server } from './server';
import { fakeStats } from './stats-data';

export { fakeStats };

// Datos inventados. Nunca datos reales de alumnado ni profesorado.
type Course = Schemas['Course'];
type Teacher = Schemas['Teacher'];
type Settings = Schemas['Settings'];
type Subject = Schemas['Subject'];
type Stats = Schemas['Stats'];

export const fakeTeachers = [
  {
    id: '665f0000000000000000a002',
    name: 'Pablo Bases Prueba',
    email: 'pablo.bases.prueba@edu.gva.es',
    status: 'active',
    locale: 'es',
    headOfStudies: false,
    legacyManager: false,
  },
  {
    id: '665f0000000000000000a001',
    name: 'Marta Tutora Prueba',
    email: 'marta.tutora.prueba@edu.gva.es',
    status: 'invited',
    locale: 'es',
    headOfStudies: false,
    legacyManager: false,
  },
  {
    id: '665f0000000000000000a003',
    name: 'Baja Prueba',
    email: 'baja.prueba@edu.gva.es',
    status: 'disabled',
    locale: 'es',
    headOfStudies: false,
    legacyManager: false,
  },
] as const satisfies Teacher[];

export const DEFAULT_LIMITS = {
  maxExamsPerWeek: 3,
  maxExamsPerDay: 2,
  maxItemsPerDay: 3,
  maxActiveLoans: 3,
} as const;

const error = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: code } }, { status });

/**
 * API de administración simulada con estado en memoria: cursos, profesorado y límites con
 * historial para deshacer. Devuelve las peticiones recibidas para comprobarlas.
 */
export function mockAdminApi(
  initial: {
    courses?: Course[];
    subjects?: Subject[];
    mailWorks?: boolean;
    stats?: (academicYear: string) => Stats;
  } = {},
) {
  const courses: Course[] = [...(initial.courses ?? [])];
  const subjects: Subject[] = [...(initial.subjects ?? [])];
  const teachers: Teacher[] = [...fakeTeachers];
  const mailWorks = initial.mailWorks ?? true;
  const invitation = (link: boolean) => ({
    sent: mailWorks && !link,
    expiresAt: '2026-12-13T10:00:00.000Z',
    ...(mailWorks && !link
      ? {}
      : { link: 'https://calendario.example.test/activar#enlace-inventado' }),
  });
  let limits: Omit<Settings, 'lastChange'> = { ...DEFAULT_LIMITS };
  const history: { previous: typeof limits; change: NonNullable<Settings['lastChange']> }[] = [];
  const requests: { method: string; path: string; query: string; body: unknown }[] = [];

  const settings = (): Settings => ({ ...limits, lastChange: history.at(-1)?.change ?? null });
  const record = async (request: Request) => {
    const url = new URL(request.url);
    const body: unknown =
      request.method === 'GET'
        ? null
        : await request
            .clone()
            .json()
            .catch(() => null);
    requests.push({
      method: request.method,
      path: url.pathname.replace('/api/v1', ''),
      query: url.search,
      body,
    });
    return url;
  };

  server.use(
    http.get('/api/v1/courses', async ({ request }) => {
      const url = await record(request);
      const year = url.searchParams.get('academicYear');
      return HttpResponse.json({
        items: courses.filter((c) => !c.archived && (!year || c.academicYear === year)),
        nextCursor: null,
      });
    }),
    http.post('/api/v1/courses', async ({ request }) => {
      await record(request);
      const body = (await request.json()) as Schemas['CreateCourseRequest'];
      if (courses.some((c) => c.name === body.name && c.academicYear === body.academicYear)) {
        return error(409, 'COURSE_EXISTS');
      }
      const course: Course = {
        id: `665f0000000000000000c${String(courses.length + 100)}`,
        name: body.name,
        cycle: body.cycle,
        level: body.level,
        academicYear: body.academicYear,
        tutorId: body.tutorId ?? null,
        delegateId: null,
        subdelegateId: null,
        archived: false,
      };
      courses.push(course);
      return HttpResponse.json(course, { status: 201 });
    }),
    http.patch('/api/v1/courses/:id', async ({ request, params }) => {
      await record(request);
      const course = courses.find((c) => c.id === params.id);
      if (!course) return error(404, 'COURSE_NOT_FOUND');
      Object.assign(course, (await request.json()) as Schemas['UpdateCourseRequest']);
      return HttpResponse.json(course);
    }),
    ...(['put', 'delete'] as const).map((method) =>
      http[method]('/api/v1/teachers/:id/head-of-studies', async ({ request, params }) => {
        await record(request);
        const index = teachers.findIndex((t) => t.id === params.id);
        const found = teachers[index];
        if (!found) return error(404, 'NOT_FOUND');
        const updated = { ...found, headOfStudies: method === 'put' };
        teachers[index] = updated;
        return HttpResponse.json(updated);
      }),
    ),
    ...(['put', 'delete'] as const).map((method) =>
      http[method]('/api/v1/teachers/:id/legacy-manager', async ({ request, params }) => {
        await record(request);
        const index = teachers.findIndex((t) => t.id === params.id);
        const found = teachers[index];
        if (!found) return error(404, 'NOT_FOUND');
        const updated = { ...found, legacyManager: method === 'put' };
        teachers[index] = updated;
        return HttpResponse.json(updated);
      }),
    ),
    http.get('/api/v1/teachers', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ items: teachers, nextCursor: null });
    }),
    http.post('/api/v1/teachers', async ({ request }) => {
      await record(request);
      const body = (await request.json()) as Schemas['CreateTeacherRequest'];
      if (teachers.some((t) => t.email === body.email)) return error(409, 'EMAIL_IN_USE');
      const teacher: Teacher = {
        id: `665f0000000000000000a${String(teachers.length + 100)}`,
        name: body.name,
        email: body.email,
        status: 'invited',
        locale: body.locale,
        headOfStudies: false,
        legacyManager: false,
      };
      teachers.push(teacher);
      return HttpResponse.json({ teacher, invitation: invitation(false) }, { status: 201 });
    }),
    http.post('/api/v1/invitations/:id/resend', async ({ request, params }) => {
      await record(request);
      const teacher = teachers.find((t) => t.id === params.id);
      if (!teacher) return error(404, 'NOT_FOUND');
      if (teacher.status !== 'invited') return error(409, 'NOT_INVITED');
      const body = (await request.json()) as Schemas['ResendInvitationRequest'];
      return HttpResponse.json(invitation(body.deliver === 'link'));
    }),
    http.get('/api/v1/subjects', async ({ request }) => {
      const url = await record(request);
      const year = url.searchParams.get('academicYear');
      return HttpResponse.json({
        items: subjects.filter((s) => !year || s.academicYear === year),
        nextCursor: null,
      });
    }),
    http.post('/api/v1/subjects', async ({ request }) => {
      await record(request);
      const body = (await request.json()) as Schemas['CreateSubjectRequest'];
      const subject: Subject = {
        id: `665f0000000000000000b${String(subjects.length + 100)}`,
        name: body.name,
        academicYear: body.academicYear,
        courseIds: body.courseIds,
        teacherIds: body.teacherIds,
      };
      subjects.push(subject);
      return HttpResponse.json(subject, { status: 201 });
    }),
    http.patch('/api/v1/subjects/:id', async ({ request, params }) => {
      await record(request);
      const subject = subjects.find((s) => s.id === params.id);
      if (!subject) return error(404, 'SUBJECT_NOT_FOUND');
      Object.assign(subject, (await request.json()) as Schemas['UpdateSubjectRequest']);
      return HttpResponse.json(subject);
    }),
    http.get('/api/v1/stats', async ({ request }) => {
      await record(request);
      const year = new URL(request.url).searchParams.get('academicYear') ?? '';
      return HttpResponse.json((initial.stats ?? fakeStats)(year));
    }),
    http.get('/api/v1/settings', async ({ request }) => {
      await record(request);
      return HttpResponse.json(settings());
    }),
    http.patch('/api/v1/settings', async ({ request }) => {
      await record(request);
      const body = (await request.json()) as Schemas['UpdateSettingsRequest'];
      const next = { ...limits, ...body };
      if (next.maxExamsPerDay > next.maxExamsPerWeek || next.maxExamsPerDay > next.maxItemsPerDay) {
        return error(400, 'INCONSISTENT_LIMITS');
      }
      history.push({
        previous: limits,
        change: {
          at: '2026-12-06T10:00:00.000Z',
          changedBy: { id: '665f00000000000000000003', name: 'Jefatura de Prueba' },
          changes: Object.entries(body).map(([field, to]) => ({
            field: field as keyof typeof limits,
            from: limits[field as keyof typeof limits],
            to,
          })),
        },
      });
      limits = next;
      return HttpResponse.json(settings());
    }),
    http.post('/api/v1/settings/undo', async ({ request }) => {
      await record(request);
      const last = history.pop();
      if (!last) return error(409, 'NOTHING_TO_UNDO');
      limits = last.previous;
      return HttpResponse.json(settings());
    }),
  );

  return {
    requests,
    courses,
    subjects,
    teachers,
    /** Cambia los límites "por otra persona", sin pasar por la interfaz. */
    setLimitsBehindTheScenes(next: Partial<typeof limits>) {
      limits = { ...limits, ...next };
    },
  };
}
