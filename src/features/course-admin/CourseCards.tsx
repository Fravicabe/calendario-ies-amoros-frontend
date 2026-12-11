import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { BackpackIcon, UserPlusIcon, UsersIcon } from '../../components/icons';
import './course-admin.css';

export interface CourseCard {
  id: string;
  name: string;
  /** Línea corta bajo el nombre: año, papel en el curso, tutoría... */
  meta: string;
  /** Ver el alumnado del curso. */
  students: string;
  /** Invitar alumnos: solo si quien mira puede hacerlo. */
  invite?: string | undefined;
}

/**
 * Un curso por tarjeta, con las dos cosas que se hacen con su alumnado a la vista:
 * «Invitar alumnos» (botón principal) y «Ver alumnado».
 */
export function CourseCards({
  courses,
  headingLevel,
  label,
}: {
  courses: readonly CourseCard[];
  headingLevel: 2 | 3;
  label?: string | undefined;
}) {
  const { t } = useTranslation();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <ul className="course-cards" aria-label={label}>
      {courses.map((course) => (
        <li key={course.id} className="course-card">
          <div className="course-card__head">
            <span className="course-card__icon" aria-hidden="true">
              <BackpackIcon size={28} />
            </span>
            <div>
              <Heading className="course-card__name">{course.name}</Heading>
              {course.meta && <p className="course-card__meta">{course.meta}</p>}
            </div>
          </div>
          <div className="course-card__actions">
            {course.invite && (
              <Link className="btn btn--primary" to={course.invite}>
                <UserPlusIcon size={20} />
                {t('courseAdmin.admit')} <span className="visually-hidden">{course.name}</span>
              </Link>
            )}
            <Link className="btn btn--secondary" to={course.students}>
              <UsersIcon size={20} />
              {t('courseAdmin.view')} <span className="visually-hidden">{course.name}</span>
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
