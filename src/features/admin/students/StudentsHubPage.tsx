import { useTranslation } from 'react-i18next';
import { usePageTitle } from '../../../app/usePageTitle';
import { errorMessage } from '../../../api/error-message';
import { Notice } from '../../../components/Notice';
import { CourseCards } from '../../course-admin/CourseCards';
import { useCourses, useTeachers } from '../api';
import { useAdminYear } from '../useAdminYear';
import { YearSelect } from '../YearSelect';

/**
 * Puerta de entrada al alumnado desde el panel: todos los cursos del año en tarjetas, por
 * ciclo, con «Invitar alumnos» y «Ver alumnado» a la vista.
 */
export function StudentsHubPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.students.title'));
  const { year, years, setYear } = useAdminYear();
  const courses = useCourses(year);
  const teachers = useTeachers();
  const tutorName = (id: string | null) =>
    (id && teachers.data?.find((teacher) => teacher.id === id)?.name) ?? t('admin.courses.noTutor');
  const cycles = [...new Set((courses.data ?? []).map((c) => c.cycle))].sort((x, y) =>
    x.localeCompare(y),
  );

  return (
    <>
      <h1>{t('admin.students.title')}</h1>
      <p>{t('admin.students.intro')}</p>
      <YearSelect value={year} years={years} onChange={setYear} />
      {courses.isPending && <p role="status">{t('common.loading')}</p>}
      {courses.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, courses.error)}
        </Notice>
      )}
      {courses.isSuccess && courses.data.length === 0 && (
        <p>{t('admin.students.empty', { year })}</p>
      )}
      {cycles.map((cycle) => (
        <section key={cycle} className="course-cards-group">
          <h2>{cycle}</h2>
          <CourseCards
            headingLevel={3}
            label={cycle}
            courses={(courses.data ?? [])
              .filter((course) => course.cycle === cycle)
              .map((course) => ({
                id: course.id,
                name: course.name,
                meta: t('admin.courses.tutor', { name: tutorName(course.tutorId) }),
                students: `/admin/alumnado/${course.id}`,
                invite: `/admin/alumnado/${course.id}/invitar`,
              }))}
          />
        </section>
      ))}
    </>
  );
}
