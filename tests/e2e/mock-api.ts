import type { Page, Route } from '@playwright/test';
import { fakeStats } from '../mocks/stats-data';

// Datos inventados. Nunca datos reales de alumnado ni profesorado.
export const student = {
  id: '665f00000000000000000001',
  email: 'alumna.prueba@alu.edu.gva.es',
  name: 'Alumna de Prueba',
  role: 'student',
  locale: 'es',
  headOfStudies: false,
  legacyManager: false,
} as const;

export const course = {
  id: '665f0000000000000000c001',
  name: '1º DAW',
  academicYear: '2026-2027',
  roles: ['student'],
  delegatesCanPublish: false,
  delegateSubjects: [],
} as const;

export const admin = {
  id: '665f00000000000000000003',
  email: 'jefatura.prueba@edu.gva.es',
  name: 'Jefatura de Prueba',
  role: 'admin',
  locale: 'es',
  headOfStudies: false,
  legacyManager: false,
} as const;

export const teacher = {
  id: '665f00000000000000000002',
  email: 'profesor.prueba@edu.gva.es',
  name: 'Profesor de Prueba',
  role: 'teacher',
  locale: 'es',
  headOfStudies: false,
  legacyManager: false,
} as const;

export const teachers = [
  {
    id: '665f0000000000000000a001',
    name: 'Marta Tutora Prueba',
    email: 'marta.tutora.prueba@edu.gva.es',
    status: 'active',
    locale: 'es',
    headOfStudies: false,
    legacyManager: false,
  },
] as const;

export const CSRF = 'csrf-token-e2e';
/** Token inventado del enlace de la primera configuración. */
export const SETUP_TOKEN = 'S'.repeat(43);

function json(route: Route, status: number, body: unknown) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

/**
 * Simula la API del backend: sin sesión hasta que se inicia o activa la cuenta, con las
 * mismas respuestas que documenta el contrato OpenAPI.
 */
export async function mockApi(
  page: Page,
  options: {
    signedIn?: boolean;
    as?: typeof student | typeof admin | typeof teacher;
    /**
     * Exámenes, entregas y eventos inventados alrededor de `today` (fija el reloj de la página
     * en ese día) y una asignatura del profesor.
     */
    calendar?: { today: string; overdue?: boolean };
    /** Delegado o subdelegado: roles del alumno en su curso. */
    studentRoles?: ('student' | 'delegate' | 'subdelegate')[];
  } = {},
) {
  let signedIn = options.signedIn ?? false;
  const me = options.as ?? student;
  const courses: Record<string, unknown>[] = [];
  const students = [
    {
      id: '665f0000000000000000d001',
      name: 'Ana Activa Prueba',
      email: 'ana.activa@alu.edu.gva.es',
      status: 'active',
      subjectIds: [] as string[],
    },
  ];
  const limitsHistory: Record<string, number>[] = [];
  let limits: Record<string, number> = {
    maxExamsPerWeek: 3,
    maxExamsPerDay: 2,
    maxItemsPerDay: 3,
    maxActiveLoans: 3,
  };
  const settings = () => ({
    ...limits,
    lastChange: limitsHistory.length
      ? {
          at: '2026-12-06T10:00:00.000Z',
          changedBy: { id: admin.id, name: admin.name },
          changes: [],
        }
      : null,
  });
  // Calendario escolar del año en curso, con dos días oficiales inventados.
  const now = new Date();
  const start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const schoolYear = `${String(start)}-${String(start + 1)}`;
  let nonLectiveDays: Record<string, unknown>[] = [
    {
      id: '665f00000000000000000d01',
      from: `${String(start)}-10-09`,
      to: `${String(start)}-10-09`,
      name: { es: 'Día de la Comunitat Valenciana', ca: 'Dia de la Comunitat Valenciana' },
      scope: 'regional',
      source: 'official',
    },
    {
      id: '665f00000000000000000d02',
      from: `${String(start)}-12-23`,
      to: `${String(start + 1)}-01-06`,
      name: { es: 'Vacaciones de Navidad', ca: 'Vacances de Nadal' },
      scope: 'regional',
      source: 'official',
    },
  ];
  const daysHistory: (typeof nonLectiveDays)[] = [];
  let admins: Record<string, unknown>[] = [
    {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      status: 'active',
      locale: 'es',
      headOfStudies: false,
      legacyManager: false,
    },
  ];
  const schoolCalendar = () => ({
    academicYear: schoolYear,
    startDate: `${String(start)}-09-08`,
    endDate: `${String(start + 1)}-06-18`,
    nonLectiveDays,
    canUndo: daysHistory.length > 0,
  });
  const requests: { method: string; path: string; body: unknown; csrf: string | null }[] = [];
  const subject = { id: '665f0000000000000000b001', name: 'Programación', color: 0 };
  let entries: Record<string, unknown>[] = options.calendar
    ? [
        ...calendarEntries(me.role, options.calendar.today),
        ...(options.calendar.overdue ? pastAssignments(me.role, options.calendar.today) : []),
      ]
    : [];
  let nextEntry = 1;
  const legacyRequests: Record<string, unknown>[] = [];

  if (options.calendar)
    await page.clock.setFixedTime(new Date(`${options.calendar.today}T10:00:00`));
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/v1', '');
    const body: unknown = request.postData() ? request.postDataJSON() : null;
    requests.push({
      method: request.method(),
      path,
      body,
      csrf: request.headers()['x-csrf-token'] ?? null,
    });

    if (path === '/auth/me') {
      return signedIn
        ? json(route, 200, {
            user: me,
            csrfToken: CSRF,
            courses:
              me.role === 'student'
                ? [{ ...course, roles: options.studentRoles ?? ['student'] }]
                : me.role === 'teacher'
                  ? [{ ...course, roles: ['teacher', 'tutor'] }]
                  : [],
          })
        : json(route, 401, { error: { code: 'UNAUTHENTICATED', message: 'Inicia sesión' } });
    }
    if (path === '/auth/login') {
      const { password } = body as { password: string };
      if (password !== 'contraseña-correcta') {
        return json(route, 401, {
          error: { code: 'INVALID_CREDENTIALS', message: 'Correo o contraseña incorrectos' },
        });
      }
      signedIn = true;
      return json(route, 200, { user: student, csrfToken: CSRF });
    }
    if (path === '/auth/activate') {
      signedIn = true;
      return json(route, 200, { user: me, csrfToken: CSRF });
    }
    // Verificación en dos pasos: clave y códigos inventados.
    if (path === '/auth/2fa') return json(route, 200, { enabled: false, recoveryCodesLeft: 0 });
    if (path === '/auth/2fa/setup') {
      return json(route, 200, {
        secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
        otpauthUri: 'otpauth://totp/Calendario:profe?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
      });
    }
    if (path === '/auth/2fa/enable') {
      return json(route, 200, { recoveryCodes: ['0a1b2-c3d4e', 'f5a6b-7c8d9'] });
    }
    if (path === '/setup') return json(route, 200, { available: !signedIn });
    if (path === '/setup/admin') {
      // Como el backend: el enlace apunta a APP_ORIGIN, que es el propio frontend.
      return json(route, 201, {
        link: `${new URL(request.url()).origin}/activar#${SETUP_TOKEN}`,
        expiresAt: '2026-12-13T10:00:00.000Z',
      });
    }
    if (path.endsWith('/students') && request.method() === 'GET') {
      return json(route, 200, { items: students, nextCursor: null });
    }
    if (path.endsWith('/students') && request.method() === 'POST') {
      const { emails } = body as { emails: string[] };
      const results = emails.map((email) => {
        if (!email.endsWith('@alu.edu.gva.es')) {
          return { email, status: 'rejected', reason: 'INVALID_EMAIL' };
        }
        const id = `665f0000000000000000d${String(students.length + 100)}`;
        students.push({
          id,
          name: email.split('@')[0] ?? email,
          email,
          status: 'invited',
          subjectIds: [],
        });
        return {
          email,
          status: 'invited',
          studentId: id,
          invitation: { sent: true, expiresAt: '2026-12-13T10:00:00.000Z' },
        };
      });
      const count = (status: string) => results.filter((r) => r.status === status).length;
      return json(route, 200, {
        results,
        summary: {
          invited: count('invited'),
          enrolled: 0,
          alreadyEnrolled: 0,
          rejected: count('rejected'),
        },
      });
    }
    if (path.includes('/students/') && request.method() === 'DELETE') {
      const index = students.findIndex((s) => path.endsWith(s.id));
      if (index >= 0) students.splice(index, 1);
      return route.fulfill({ status: 204 });
    }
    if (path === '/courses' && request.method() === 'GET' && me.role === 'teacher') {
      return json(route, 200, {
        items: [
          {
            ...course,
            cycle: 'DAW',
            level: 'superior',
            tutorId: teacher.id,
            delegateId: null,
            subdelegateId: null,
            archived: false,
          },
        ],
        nextCursor: null,
      });
    }
    if (path === '/courses' && request.method() === 'GET') {
      return json(route, 200, { items: courses.filter((c) => !c.archived), nextCursor: null });
    }
    if (path === '/courses' && request.method() === 'POST') {
      const created = {
        ...(body as Record<string, unknown>),
        id: `665f0000000000000000c${String(courses.length + 100)}`,
        delegateId: null,
        subdelegateId: null,
        archived: false,
      };
      courses.push(created);
      return json(route, 201, created);
    }
    if (path === '/teachers' && request.method() === 'GET') {
      return json(route, 200, { items: teachers, nextCursor: null });
    }
    if (path === '/teachers' && request.method() === 'POST') {
      const { name, email, locale } = body as { name: string; email: string; locale: string };
      // Como en producción mientras no haya correo configurado: el enlace se entrega a mano.
      return json(route, 201, {
        teacher: {
          id: '665f0000000000000000a101',
          name,
          email,
          locale,
          status: 'invited',
          headOfStudies: false,
          legacyManager: false,
        },
        invitation: {
          sent: false,
          expiresAt: '2026-12-13T10:00:00.000Z',
          link: 'https://calendario.example.test/activar#enlace-inventado-e2e',
        },
      });
    }
    if (path === '/subjects' && options.calendar) {
      return json(route, 200, {
        items: [{ ...subject, courseIds: [course.id], teacherIds: [teacher.id] }],
        nextCursor: null,
      });
    }
    if (path === '/subjects') return json(route, 200, { items: [], nextCursor: null });
    if (path === '/calendar/search') {
      // Como el servidor: sin mayúsculas ni tildes.
      const plain = (text: string) =>
        text
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '')
          .toLowerCase();
      const q = plain(new URL(request.url()).searchParams.get('q') ?? '');
      const items = entries.filter((e) => plain(String(e.title)).includes(q));
      return json(route, 200, {
        items,
        subjects: items.some((e) => e.subjectId) ? [subject] : [],
      });
    }
    if (path === '/calendar') {
      const query = new URL(request.url()).searchParams;
      const from = query.get('from') ?? '';
      const to = query.get('to') ?? '';
      const type = query.get('type');
      const items = entries.filter(
        (e) => String(e.date) <= to && String(e.endDate) >= from && (!type || e.type === type),
      );
      return json(route, 200, {
        from,
        to,
        items,
        subjects: items.some((e) => e.subjectId) ? [subject] : [],
      });
    }
    if (path === '/entries' && request.method() === 'POST') {
      const input = body as Record<string, unknown>;
      const date = String(input.date);
      const weekday = new Date(`${date}T12:00:00`).getDay();
      if ((weekday === 0 || weekday === 6) && !input.confirmNonLective) {
        return json(route, 409, {
          error: {
            code: 'NON_LECTIVE_DAY',
            message: 'Ese día no hay clase',
            details: { date, reason: 'weekend' },
          },
        });
      }
      const created = {
        id: `665f00000000000000e1${String(nextEntry++).padStart(4, '0')}`,
        endDate: date,
        authorId: me.id,
        visibility: 'course',
        hidden: false,
        canEdit: true,
        canHide: false,
        done: false,
        ...Object.fromEntries(Object.entries(input).filter(([k]) => !k.startsWith('confirm'))),
      };
      entries = [...entries, created];
      return json(route, 201, created);
    }
    if (path.startsWith('/entries/') && path.endsWith('/history')) {
      return json(route, 200, {
        items: [
          {
            id: '665f0000000000000000f001',
            action: 'create',
            actor: { id: teacher.id, name: teacher.name },
            changes: [],
            at: '2026-12-01T09:00:00.000Z',
          },
        ],
        nextCursor: null,
      });
    }
    if (path.startsWith('/entries/') && path.endsWith('/done')) {
      const id = path.split('/')[2];
      const done = request.method() === 'PUT';
      entries = entries.map((e) => (e.id === id ? { ...e, done } : e));
      return json(
        route,
        200,
        entries.find((e) => e.id === id),
      );
    }
    if (path.startsWith('/entries/') && request.method() === 'PATCH') {
      const id = path.split('/')[2];
      const input = body as Record<string, unknown>;
      entries = entries.map((e) =>
        e.id === id
          ? {
              ...e,
              ...Object.fromEntries(
                Object.entries(input).filter(([k]) => !k.startsWith('confirm')),
              ),
              endDate: input.endDate ?? input.date ?? e.endDate,
            }
          : e,
      );
      return json(
        route,
        200,
        entries.find((e) => e.id === id),
      );
    }
    if (path.startsWith('/entries/') && request.method() === 'DELETE') {
      const id = path.split('/')[2];
      entries = entries.filter((e) => e.id !== id);
      return route.fulfill({ status: 204 });
    }
    if (path.endsWith('/delegates')) return json(route, 200, body);
    if (path.startsWith('/courses/') && request.method() === 'PATCH') {
      const found = courses.find((c) => path.endsWith(String(c.id)));
      Object.assign(found ?? {}, body);
      return json(route, 200, found);
    }
    if (path === '/stats') {
      const year = new URL(request.url()).searchParams.get('academicYear') ?? '';
      return json(route, 200, fakeStats(year));
    }
    if (path === '/settings' && request.method() === 'GET') return json(route, 200, settings());
    if (path === '/settings' && request.method() === 'PATCH') {
      limitsHistory.push(limits);
      limits = { ...limits, ...(body as Record<string, number>) };
      return json(route, 200, settings());
    }
    if (path === '/settings/undo') {
      limits = limitsHistory.pop() ?? limits;
      return json(route, 200, settings());
    }
    if (path === '/ical/token') {
      if (request.method() === 'POST') {
        return json(route, 201, {
          url: `https://calendario.example.test/api/v1/ical/${'e'.repeat(64)}.ics`,
        });
      }
      if (request.method() === 'DELETE') return route.fulfill({ status: 204 });
      return json(route, 200, { active: false });
    }
    if (/^\/courses\/[0-9a-f]{24}\/workload$/.test(path)) {
      // Carga calculada con las mismas entradas inventadas del calendario.
      const query = new URL(request.url()).searchParams;
      const from = query.get('from') ?? '';
      const to = query.get('to') ?? '';
      const count = (date: string, type: string) =>
        entries.filter((e) => e.date === date && e.type === type).length;
      const days = [];
      for (let date = from; date <= to; date = shiftDay(date, 1)) {
        const weekday = new Date(`${date}T12:00:00`).getDay();
        const weekend = weekday === 0 || weekday === 6;
        const exams = count(date, 'exam');
        const assignments = count(date, 'assignment');
        days.push({
          date,
          lective: !weekend,
          ...(weekend ? { nonLective: { date, reason: 'weekend' } } : {}),
          exams,
          assignments,
          groupNotes: count(date, 'group_note'),
          loaded: exams >= 2 || exams + assignments >= 3,
        });
      }
      const weeks = [];
      for (let start = from; start <= to; start = shiftDay(start, 7)) {
        const end = shiftDay(start, 6);
        const inWeek = days.filter((d) => d.date >= start && d.date <= end);
        const exams = inWeek.reduce((sum, d) => sum + d.exams, 0);
        weeks.push({
          week: start,
          start,
          end,
          exams,
          assignments: inWeek.reduce((sum, d) => sum + d.assignments, 0),
          overloaded: exams > 3,
        });
      }
      return json(route, 200, {
        courseId: path.split('/')[2],
        from,
        to,
        limits: { maxExamsPerWeek: 3, maxExamsPerDay: 2, maxItemsPerDay: 3 },
        weeks,
        days,
      });
    }
    if (path === '/school-calendar') {
      const asked = new URL(request.url()).searchParams.get('academicYear');
      if (asked !== schoolYear) {
        return json(route, 404, { error: { code: 'SCHOOL_CALENDAR_NOT_FOUND', message: '' } });
      }
      return json(route, 200, schoolCalendar());
    }
    if (path === `/school-calendar/${schoolYear}/days` && request.method() === 'POST') {
      const day = body as { from: string; to?: string };
      daysHistory.push(nonLectiveDays);
      nonLectiveDays = [
        ...nonLectiveDays,
        { ...day, to: day.to ?? day.from, id: '665f00000000000000000d99', source: 'manual' },
      ];
      return json(route, 201, schoolCalendar());
    }
    if (path === `/school-calendar/${schoolYear}/undo`) {
      nonLectiveDays = daysHistory.pop() ?? nonLectiveDays;
      return json(route, 200, schoolCalendar());
    }
    if (path === '/admins' && request.method() === 'GET') {
      return json(route, 200, { items: admins, nextCursor: null });
    }
    if (path === '/admins' && request.method() === 'POST') {
      const { name, email, locale } = body as { name: string; email: string; locale: string };
      // Para la prueba, la persona invitada ya ha activado su cuenta.
      const created = {
        id: '665f0000000000000000e101',
        name,
        email,
        locale,
        status: 'active',
        headOfStudies: false,
        legacyManager: false,
      };
      admins = [...admins, created];
      return json(route, 201, {
        admin: created,
        invitation: { sent: true, expiresAt: '2026-12-13T10:00:00.000Z' },
      });
    }
    if (path.startsWith('/admins/') && request.method() === 'DELETE') {
      admins = admins.filter((a) => !path.endsWith(String(a.id)));
      if (path.endsWith(admin.id)) signedIn = false;
      return route.fulfill({ status: 204 });
    }
    if (path === '/auth/logout') {
      signedIn = false;
      return route.fulfill({ status: 204 });
    }
    // Legado: un libro disponible, ranking, cifras y un préstamo a punto de vencer.
    if (path.startsWith('/legacy')) {
      const legacyItem = {
        id: '665f0000000000000000e001',
        name: 'Libro de IPE II',
        description: 'Con algunas notas a lápiz.',
        kind: 'loan',
        condition: 'good',
        subjectName: 'IPE II',
        relatedCourses: [{ id: course.id, name: course.name }],
        promotion: { courseName: '2º DAW', academicYear: '2025-2026' },
        status: 'available',
        location: 'Biblioteca',
        photoIds: [],
        mine: false,
        canManage: me.role !== 'student',
        createdAt: '2026-11-02T10:00:00.000Z',
      };
      const loan = {
        id: '665f0000000000000000a901',
        item: { id: '665f0000000000000000e002', name: 'Diccionario', kind: 'loan' },
        kind: 'loan',
        handedAt: '2026-11-04T10:00:00.000Z',
        dueDate: '2026-12-20',
        overdue: false,
        returnedAt: null,
        returnCondition: null,
        note: null,
        ...(me.role === 'student' ? {} : { student: { id: student.id, name: student.name } }),
      };
      if (path === '/legacy/items')
        return json(route, 200, { items: [legacyItem], nextCursor: null });
      if (path === `/legacy/items/${legacyItem.id}`) return json(route, 200, legacyItem);
      if (path === `/legacy/items/${legacyItem.id}/requests` && request.method() === 'POST') {
        const created = {
          id: '665f0000000000000000d001',
          item: { id: legacyItem.id, name: legacyItem.name, kind: 'loan' },
          status: 'pending',
          reason: 'No tengo el libro',
          createdAt: '2026-12-08T10:00:00.000Z',
          position: 1,
        };
        legacyRequests.push(created);
        return json(route, 201, created);
      }
      if (path === `/legacy/items/${legacyItem.id}/requests`)
        return json(route, 200, { items: [] });
      if (path === '/legacy/ranking') {
        return json(route, 200, {
          items: [
            { position: 1, courseName: '2º DAW', academicYear: '2025-2026', donated: 12 },
            { position: 2, courseName: '2º SMR', academicYear: '2025-2026', donated: 7 },
          ],
        });
      }
      if (path === '/legacy/summary') {
        return json(route, 200, { items: [{ subjectName: 'IPE II', count: 1 }] });
      }
      if (path === '/legacy/me') {
        return json(route, 200, {
          items: [],
          requests: legacyRequests,
          loans: [loan],
          activeLoans: 1,
          maxActiveLoans: 3,
          pendingRequests: legacyRequests.length,
          maxPendingRequests: 3,
          overdue: false,
          remindReturns: true,
        });
      }
      if (path === '/legacy/stats') {
        return json(route, 200, {
          donated: 20,
          available: 8,
          pendingApproval: 2,
          handedOver: 15,
          activeLoans: 9,
          overdueLoans: 1,
          savingsCents: 42000,
        });
      }
      if (path === '/legacy/loans') return json(route, 200, { items: [loan] });
    }
    return json(route, 404, { error: { code: 'NOT_FOUND', message: 'No encontrado' } });
  });

  return { requests };
}

/** "AAAA-MM-DD" de `today` más `days` días. */
export function shiftDay(today: string, days: number): string {
  const date = new Date(`${today}T12:00:00`);
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Entradas inventadas alrededor de hoy para las pruebas del calendario. */
function calendarEntries(role: string, today: string): Record<string, unknown>[] {
  const base = {
    courseId: course.id,
    authorId: teacher.id,
    visibility: 'course',
    hidden: false,
    canHide: false,
    done: false,
    canEdit: role === 'teacher',
  };
  return [
    {
      ...base,
      id: '665f00000000000000e00001',
      type: 'exam',
      title: 'Examen tema 3',
      description: 'Entra todo el tema 3 y los ejercicios de clase.',
      date: today,
      endDate: today,
      time: '09:30',
      subjectId: '665f0000000000000000b001',
    },
    {
      ...base,
      id: '665f00000000000000e00002',
      type: 'assignment',
      title: 'Práctica de formularios',
      date: shiftDay(today, 1),
      endDate: shiftDay(today, 1),
      subjectId: '665f0000000000000000b001',
    },
    {
      ...base,
      id: '665f00000000000000e00003',
      type: 'event',
      title: 'Charla de ciberseguridad',
      date: shiftDay(today, 1),
      endDate: shiftDay(today, 2),
    },
  ];
}

/** Dos entregas de hace unos días: una sin marcar como hecha (atrasada) y otra hecha. */
function pastAssignments(role: string, today: string): Record<string, unknown>[] {
  const base = {
    courseId: course.id,
    authorId: teacher.id,
    visibility: 'course',
    hidden: false,
    canHide: false,
    canEdit: role === 'teacher',
    type: 'assignment',
    subjectId: '665f0000000000000000b001',
  };
  return [
    {
      ...base,
      id: '665f00000000000000e00010',
      title: 'Memoria del proyecto',
      date: shiftDay(today, -4),
      endDate: shiftDay(today, -4),
      done: false,
    },
    {
      ...base,
      id: '665f00000000000000e00011',
      title: 'Ejercicios de bucles',
      date: shiftDay(today, -1),
      endDate: shiftDay(today, -1),
      done: true,
    },
  ];
}
