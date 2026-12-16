import { http, HttpResponse } from 'msw';
import type { Schemas } from '../../src/api/client';
import { fakeTeacher } from './data';
import { server } from './server';

// Datos inventados. Nunca datos reales de alumnado ni profesorado.
type Student = Schemas['CourseStudent'];
type AdmissionResult = Schemas['AdmissionResult'];

export const COURSE_ID = '665f0000000000000000c001';

export const fakeStudents: Student[] = [
  {
    id: '665f0000000000000000d001',
    name: 'Ana Activa Prueba',
    email: 'ana.activa@alu.edu.gva.es',
    status: 'active',
    subjectIds: [],
  },
  {
    id: '665f0000000000000000d002',
    name: 'Bruno Invitado Prueba',
    email: 'bruno.invitado@alu.edu.gva.es',
    status: 'invited',
    subjectIds: ['665f0000000000000000b001'],
  },
  {
    id: '665f0000000000000000d003',
    name: 'Carla Activa Prueba',
    email: 'carla.activa@alu.edu.gva.es',
    status: 'active',
    subjectIds: [],
  },
];

export const fakeSubjects = [
  { id: '665f0000000000000000b001', name: 'Bases de Datos' },
  { id: '665f0000000000000000b002', name: 'Programación' },
].map((s) => ({
  ...s,
  academicYear: '2026-2027',
  courseIds: [COURSE_ID],
  // El profesor de prueba imparte Programación.
  teacherIds: s.name === 'Programación' ? [fakeTeacher.id] : [],
}));

const error = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: code } }, { status });

/** API del curso simulada con estado en memoria. */
export function mockCourseAdminApi(options: { mailWorks?: boolean } = {}) {
  const mailWorks = options.mailWorks ?? true;
  const students: Student[] = fakeStudents.map((s) => ({ ...s }));
  const course: Schemas['Course'] = {
    id: COURSE_ID,
    name: '1º DAW',
    cycle: 'DAW',
    level: 'superior',
    academicYear: '2026-2027',
    tutorId: '665f00000000000000000002',
    delegateId: '665f0000000000000000d001',
    subdelegateId: null,
    archived: false,
  };
  const requests: { method: string; path: string; body: unknown }[] = [];
  const record = async (request: Request) => {
    const body: unknown =
      request.method === 'GET' || request.method === 'DELETE'
        ? null
        : await request
            .clone()
            .json()
            .catch(() => null);
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname.replace('/api/v1', ''),
      body,
    });
  };
  const invitation = {
    sent: mailWorks,
    expiresAt: '2026-12-13T10:00:00.000Z',
    ...(mailWorks ? {} : { link: 'https://calendario.example.test/activar#enlace-alumno' }),
  };

  server.use(
    http.get('/api/v1/courses', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ items: [course], nextCursor: null });
    }),
    http.get('/api/v1/courses/:id/students', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ items: students, nextCursor: null });
    }),
    http.get('/api/v1/subjects', async ({ request }) => {
      await record(request);
      return HttpResponse.json({ items: fakeSubjects, nextCursor: null });
    }),
    http.post('/api/v1/courses/:id/students', async ({ request }) => {
      await record(request);
      const body = (await request.json()) as Schemas['AdmitStudentsRequest'];
      const seen = new Set<string>();
      const results: AdmissionResult[] = body.emails.map((email) => {
        if (seen.has(email)) return { email, status: 'rejected', reason: 'DUPLICATE' };
        seen.add(email);
        if (!email.endsWith('@alu.edu.gva.es')) {
          return { email, status: 'rejected', reason: 'INVALID_EMAIL' };
        }
        const existing = students.find((s) => s.email === email);
        if (existing) return { email, status: 'already_enrolled', studentId: existing.id };
        const student: Student = {
          id: `665f0000000000000000d${String(students.length + 100)}`,
          name: email.split('@')[0] ?? email,
          email,
          status: 'invited',
          subjectIds: body.subjectIds ?? [],
        };
        students.push(student);
        return { email, status: 'invited', studentId: student.id, invitation };
      });
      const count = (status: AdmissionResult['status']) =>
        results.filter((r) => r.status === status).length;
      return HttpResponse.json({
        results,
        summary: {
          invited: count('invited'),
          enrolled: count('enrolled'),
          alreadyEnrolled: count('already_enrolled'),
          rejected: count('rejected'),
        },
      });
    }),
    http.patch('/api/v1/courses/:id/students/:studentId', async ({ request, params }) => {
      await record(request);
      const student = students.find((s) => s.id === params.studentId);
      if (!student) return error(404, 'STUDENT_NOT_FOUND');
      student.name = ((await request.json()) as { name: string }).name;
      return HttpResponse.json(student);
    }),
    http.delete('/api/v1/courses/:id/students/:studentId', async ({ request, params }) => {
      await record(request);
      const index = students.findIndex((s) => s.id === params.studentId);
      if (index < 0) return error(404, 'STUDENT_NOT_FOUND');
      students.splice(index, 1);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('/api/v1/invitations/:id/resend', async ({ request }) => {
      await record(request);
      const body = (await request.clone().json()) as { deliver?: string };
      // Con «link» el servidor no envía correo y devuelve el enlace.
      if (body.deliver === 'link') {
        const withLink: Schemas['InvitationInfo'] = {
          sent: false,
          expiresAt: invitation.expiresAt,
          link: 'https://calendario.example.test/activar#enlace-alumno',
        };
        return HttpResponse.json(withLink);
      }
      return HttpResponse.json(invitation);
    }),
    ...(['put', 'delete'] as const).map((method) =>
      http[method]('/api/v1/courses/:id/delegates-publish', async ({ request }) => {
        await record(request);
        return HttpResponse.json({ delegatesCanPublish: method === 'put' });
      }),
    ),
    http.put('/api/v1/courses/:id/delegates', async ({ request }) => {
      await record(request);
      Object.assign(course, (await request.json()) as Schemas['SetDelegatesRequest']);
      return HttpResponse.json(course);
    }),
  );

  return { requests, students, course };
}
