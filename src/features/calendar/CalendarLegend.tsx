import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { EntryType } from './api';
import type { CourseMark } from './course-mark';
import { CourseTag, SubjectDot } from './EntryItem';
import { ENTRY_ICONS } from './model';

const TYPES: EntryType[] = ['exam', 'assignment', 'event'];

interface Props {
  subjects: readonly { id: string; name: string; color: number }[];
  /** Cursos que se ven a la vez: cada uno con su etiqueta y un botón para ocultarlo. */
  courses?: readonly CourseMark[] | undefined;
  hiddenCourses?: readonly string[] | undefined;
  onToggleCourse?: ((id: string) => void) | undefined;
}

/**
 * Leyenda bajo el calendario: la forma de cada tipo (examen relleno, entrega suave, evento con
 * contorno) y el color de cada asignatura que aparece en lo que se ve.
 */
export function CalendarLegend({
  subjects,
  courses = [],
  hiddenCourses = [],
  onToggleCourse,
}: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section className="calendar-legend" aria-labelledby={titleId}>
      <h2 id={titleId} className="calendar-legend__title">
        {t('calendar.legend.title')}
      </h2>
      <ul className="calendar-legend__list" aria-label={t('calendar.legend.types')}>
        {TYPES.map((type) => {
          const Icon = ENTRY_ICONS[type];
          return (
            <li key={type} className="calendar-legend__item">
              <span className={`calendar-legend__sample entry--${type}`} aria-hidden="true">
                <Icon size={12} />
              </span>
              {t(`calendar.types.${type}`)}
            </li>
          );
        })}
      </ul>
      {courses.length > 0 && (
        <ul className="calendar-legend__list" aria-label={t('calendar.legend.courses')}>
          {courses.map((course) => {
            const shown = !hiddenCourses.includes(course.id);
            return (
              <li key={course.id}>
                <button
                  type="button"
                  className="course-toggle"
                  aria-pressed={shown}
                  onClick={() => onToggleCourse?.(course.id)}
                >
                  <CourseTag course={course} />
                  {course.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {subjects.length > 0 && (
        <ul className="calendar-legend__list" aria-label={t('calendar.legend.subjects')}>
          {subjects.map((subject) => (
            <li key={subject.id} className="calendar-legend__item">
              <SubjectDot color={subject.color} />
              {subject.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
