import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Notice } from '../../../components/Notice';
import '../../../components/components.css';
import { academicYearOf, shiftAcademicYear } from '../academic-year';
import { useCourses, useTeachers } from '../api';

export interface CoursesPageState {
  /** Nombre del curso recién creado, para confirmarlo al volver del asistente. */
  created?: string;
}

/** Cursos de un año académico, con su tutor, y acceso al asistente para añadir uno. */
export function CoursesPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.courses.title'));
  const yearId = useId();
  const location = useLocation();
  const created = (location.state as CoursesPageState | null)?.created;
  const [params, setParams] = useSearchParams();
  const current = academicYearOf(new Date());
  const years = [-1, 0, 1].map((offset) => shiftAcademicYear(current, offset));
  const requested = params.get('anio');
  const year = requested && years.includes(requested) ? requested : current;

  const courses = useCourses(year);
  const teachers = useTeachers();
  const tutorName = (id: string | null) =>
    (id && teachers.data?.find((teacher) => teacher.id === id)?.name) ?? t('admin.courses.noTutor');

  return (
    <>
      <h1>{t('admin.courses.title')}</h1>
      {created && (
        <Notice tone="success" live="polite">
          {t('admin.courses.created', { name: created })}
        </Notice>
      )}
      <div className="admin-actions">
        <Link className="btn btn--primary" to={`/admin/cursos/nuevo?anio=${year}`}>
          {t('admin.courses.add')}
        </Link>
      </div>
      <div className="field">
        <label htmlFor={yearId} className="field__label">
          {t('admin.courses.year')}
        </label>
        <select
          id={yearId}
          className="field__input"
          value={year}
          onChange={(event) => {
            setParams({ anio: event.target.value }, { replace: true });
          }}
        >
          {years.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      {courses.isPending && <p role="status">{t('common.loading')}</p>}
      {courses.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, courses.error)}
        </Notice>
      )}
      {courses.isSuccess && courses.data.length === 0 && (
        <p>{t('admin.courses.empty', { year })}</p>
      )}
      {courses.isSuccess && courses.data.length > 0 && (
        <ul className="course-list" aria-label={t('admin.courses.listLabel', { year })}>
          {courses.data.map((course) => (
            <li key={course.id} className="course-list__item">
              <h2 className="course-list__name">{course.name}</h2>
              <p className="course-list__meta">
                {t('admin.courses.meta', {
                  cycle: course.cycle,
                  level: t(`admin.courses.levels.${course.level}`),
                })}
              </p>
              <p className="course-list__meta">
                {t('admin.courses.tutor', { name: tutorName(course.tutorId) })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
