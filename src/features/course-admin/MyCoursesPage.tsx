import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import { usePageTitle } from '../../app/usePageTitle';
import '../admin/admin.css';
import { useManagedCourses } from './useManagedCourses';

/** Cursos del profesor. Con uno solo, entra directamente en él. */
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
          <ul className="admin-sections">
            {courses.map((course) => (
              <li key={course.id}>
                <Link to={`/mi-curso/${course.id}`} className="admin-sections__link">
                  <span className="admin-sections__title">{course.name}</span>
                  <span className="admin-sections__text">
                    {[
                      course.academicYear,
                      course.tutors ? t('courseAdmin.roles.tutor') : null,
                      course.teaches ? t('courseAdmin.roles.teacher') : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
