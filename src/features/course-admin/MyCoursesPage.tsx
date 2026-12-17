import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { usePageTitle } from '../../app/usePageTitle';
import '../admin/admin.css';
import { CourseCards } from './CourseCards';
import { useManagedCourses } from './useManagedCourses';

/** Cursos del profesor, en tarjetas. Con uno solo, entra directamente en él. */
export function MyCoursesPage() {
  const { t } = useTranslation();
  usePageTitle(t('nav.myCourse'));
  const courses = useManagedCourses();
  const [only] = courses;
  if (courses.length === 1 && only) return <Navigate to={`/mi-curso/${only.id}`} replace />;

  return (
    <>
      <h1>{t('nav.myCourse')}</h1>
      {courses.length === 0 ? (
        <p>{t('courseAdmin.noCourses')}</p>
      ) : (
        <>
          <p>{t('courseAdmin.choose')}</p>
          <CourseCards
            headingLevel={2}
            courses={courses.map((course) => ({
              id: course.id,
              name: course.name,
              meta: [
                course.academicYear,
                course.tutors ? t('courseAdmin.roles.tutor') : null,
                course.teaches ? t('courseAdmin.roles.teacher') : null,
              ]
                .filter(Boolean)
                .join(' · '),
              students: `/mi-curso/${course.id}`,
              invite: course.managesStudents ? `/mi-curso/${course.id}/admitir` : undefined,
            }))}
          />
        </>
      )}
    </>
  );
}
