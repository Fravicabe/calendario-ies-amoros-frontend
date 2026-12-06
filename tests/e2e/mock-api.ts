import type { Page, Route } from '@playwright/test';
import { fakeStats } from '../mocks/stats-data';

// Datos inventados. Nunca datos reales de alumnado ni profesorado.
export const student = {
  id: '665f00000000000000000001',
  email: 'alumna.prueba@alu.edu.gva.es',
  name: 'Alumna de Prueba',
  role: 'student',
  locale: 'es',
} as const;

export const course = {
  id: '665f0000000000000000c001',
  name: '1º DAW',
  academicYear: '2026-2027',
  roles: ['student'],
} as const;

export const admin = {
  id: '665f00000000000000000003',
  email: 'jefatura.prueba@edu.gva.es',
  name: 'Jefatura de Prueba',
  role: 'admin',
  locale: 'es',
} as const;

export const teacher = {
  id: '665f00000000000000000002',
  email: 'profesor.prueba@edu.gva.es',
  name: 'Profesor de Prueba',
  role: 'teacher',
  locale: 'es',
} as const;

export const teachers = [
  {
    id: '665f0000000000000000a001',
    name: 'Marta Tutora Prueba',
    email: 'marta.tutora.prueba@edu.gva.es',
    status: 'active',
    locale: 'es',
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
  options: { signedIn?: boolean; as?: typeof student | typeof admin | typeof teacher } = {},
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
    { id: admin.id, name: admin.name, email: admin.email, status: 'active', locale: 'es' },
  ];
  const schoolCalendar = () => ({
    academicYear: schoolYear,
    startDate: `${String(start)}-09-08`,
    endDate: `${String(start + 1)}-06-18`,
    nonLectiveDays,
    canUndo: daysHistory.length > 0,
  });
  const requests: { method: string; path: string; body: unknown; csrf: string | null }[] = [];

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
                ? [course]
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
        teacher: { id: '665f0000000000000000a101', name, email, locale, status: 'invited' },
        invitation: {
          sent: false,
          expiresAt: '2026-12-13T10:00:00.000Z',
          link: 'https://calendario.example.test/activar#enlace-inventado-e2e',
        },
      });
    }
    if (path === '/subjects') return json(route, 200, { items: [], nextCursor: null });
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
      const created = { id: '665f0000000000000000e101', name, email, locale, status: 'active' };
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
    return json(route, 404, { error: { code: 'NOT_FOUND', message: 'No encontrado' } });
  });

  return { requests };
}
