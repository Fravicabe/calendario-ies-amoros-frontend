import { http, HttpResponse } from 'msw';
import type { Schemas } from '../../src/api/client';
import { server } from './server';

// Datos inventados para las pruebas (los nombres de los festivos son genéricos).
type SchoolCalendar = Schemas['SchoolCalendar'];
type NonLectiveDay = Schemas['NonLectiveDay'];

/** Días oficiales de prueba del año académico que empieza en `start`. */
export function officialDays(start: number): NonLectiveDay[] {
  return [
    {
      id: '665f00000000000000000d01',
      from: `${String(start)}-10-09`,
      to: `${String(start)}-10-09`,
      name: {
        es: 'Día de la Comunitat Valenciana',
        ca: 'Dia de la Comunitat Valenciana',
        en: 'Valencian Community Day',
      },
      scope: 'regional',
      source: 'official',
    },
    {
      id: '665f00000000000000000d02',
      from: `${String(start)}-12-23`,
      to: `${String(start + 1)}-01-06`,
      name: { es: 'Vacaciones de Navidad', ca: 'Vacances de Nadal', en: 'Christmas holidays' },
      scope: 'regional',
      source: 'official',
    },
  ];
}

const error = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: code } }, { status });

/**
 * Calendario escolar simulado con historial para deshacer. Solo existe el año `year`; los
 * demás responden 404, como un año sin fechas oficiales precargadas.
 */
export function mockSchoolCalendarApi(year: string) {
  const start = Number(year.slice(0, 4));
  const first = `${String(start)}-09-01`;
  const last = `${String(start + 1)}-08-31`;
  let days: NonLectiveDay[] = officialDays(start);
  const history: NonLectiveDay[][] = [];
  const requests: { method: string; path: string; body: unknown }[] = [];
  let nextId = 100;

  const calendar = (): SchoolCalendar => ({
    academicYear: year,
    startDate: `${String(start)}-09-08`,
    endDate: `${String(start + 1)}-06-18`,
    nonLectiveDays: days,
    canUndo: history.length > 0,
  });
  const change = (next: NonLectiveDay[]) => {
    history.push(days);
    days = next;
    return HttpResponse.json(calendar());
  };
  const record = async (request: Request) => {
    const body: unknown = await request
      .clone()
      .json()
      .catch(() => null);
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname.replace('/api/v1', ''),
      body,
    });
    return body;
  };

  server.use(
    http.get('/api/v1/school-calendar', ({ request }) => {
      const asked = new URL(request.url).searchParams.get('academicYear');
      if (asked !== year) return error(404, 'SCHOOL_CALENDAR_NOT_FOUND');
      return HttpResponse.json(calendar());
    }),
    http.post('/api/v1/school-calendar/:year/days', async ({ request }) => {
      const body = (await record(request)) as Schemas['AddNonLectiveDayRequest'];
      const to = body.to ?? body.from;
      if (body.from < first || to > last) return error(400, 'OUT_OF_ACADEMIC_YEAR');
      nextId += 1;
      const day: NonLectiveDay = {
        id: `665f00000000000000000${String(nextId)}`,
        from: body.from,
        to,
        name: body.name,
        scope: body.scope,
        source: 'manual',
      };
      history.push(days);
      days = [...days, day];
      return HttpResponse.json(calendar(), { status: 201 });
    }),
    http.delete('/api/v1/school-calendar/:year/days/:dayId', async ({ request, params }) => {
      await record(request);
      if (!days.some((day) => day.id === params.dayId)) return error(404, 'DAY_NOT_FOUND');
      return change(days.filter((day) => day.id !== params.dayId));
    }),
    http.post('/api/v1/school-calendar/:year/import', async ({ request }) => {
      await record(request);
      return change([...officialDays(start), ...days.filter((day) => day.source === 'manual')]);
    }),
    http.post('/api/v1/school-calendar/:year/undo', async ({ request }) => {
      await record(request);
      const previous = history.pop();
      if (!previous) return error(409, 'NOTHING_TO_UNDO');
      days = previous;
      return HttpResponse.json(calendar());
    }),
  );

  return {
    requests,
    get days() {
      return days;
    },
  };
}
