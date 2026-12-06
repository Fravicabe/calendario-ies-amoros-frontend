import { useQuery } from '@tanstack/react-query';
import { api, ApiError, unwrap, type Schemas } from '../../../api/client';
import type { Language } from '../../../i18n';

export type SchoolCalendar = Schemas['SchoolCalendar'];
export type NonLectiveDay = Schemas['NonLectiveDay'];
export const SCOPES = ['school', 'local', 'regional', 'national'] as const;

export const schoolCalendarKey = (academicYear: string) =>
  ['admin', 'school-calendar', academicYear] as const;

/** Calendario escolar del año, o `null` si aún no hay (ni fechas oficiales precargadas). */
export function useSchoolCalendar(academicYear: string) {
  return useQuery({
    queryKey: schoolCalendarKey(academicYear),
    queryFn: async () => {
      try {
        return await unwrap(api.GET('/school-calendar', { params: { query: { academicYear } } }));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  });
}

/** Nombre del día en el idioma de la interfaz; si falta, en castellano. */
export function dayName(day: Pick<NonLectiveDay, 'name'>, language: Language): string {
  if (language === 'ca-valencia') return day.name.ca ?? day.name.es;
  if (language === 'en') return day.name.en ?? day.name.es;
  return day.name.es;
}

/** Fecha "AAAA-MM-DD" sin desplazamientos de zona horaria. */
export function parseDate(value: string): Date {
  const [year = 0, month = 1, day = 1] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}
