import { useSearchParams } from 'react-router';
import { academicYearOf, shiftAcademicYear } from './academic-year';

/**
 * Año académico elegido en la dirección (`?anio=2026-2027`), limitado al anterior, al
 * actual y al siguiente. Sin `?anio`, el actual.
 */
export function useAdminYear() {
  const [params, setParams] = useSearchParams();
  const current = academicYearOf(new Date());
  const years = [-1, 0, 1].map((offset) => shiftAcademicYear(current, offset));
  const requested = params.get('anio');
  const year = requested && years.includes(requested) ? requested : current;
  const setYear = (next: string) => {
    setParams({ anio: next }, { replace: true });
  };
  return { year, years, current, setYear };
}
