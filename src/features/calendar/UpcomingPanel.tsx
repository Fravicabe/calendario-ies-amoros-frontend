import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useCalendar, type Entry } from './api';
import type { CourseMark } from './course-mark';
import { addDays } from './dates';
import { CourseTag, SubjectDot } from './EntryItem';
import { useDateFormat } from './format';
import { ENTRY_ICONS } from './model';

interface Props {
  today: string;
  courseId: string | undefined;
  /** Con varios cursos a la vez, el curso de cada entrada (etiqueta y nombre). */
  courseOf?: ((entry: Entry) => CourseMark | undefined) | undefined;
}

const DAYS = 7;

/**
 * «Próximos 7 días»: lo que viene, de un vistazo, encima del calendario. Cada entrada lleva
 * a su semana; el detalle se abre desde el calendario.
 */
export function UpcomingPanel({ today, courseId, courseOf }: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const to = addDays(today, DAYS - 1);
  const upcoming = useCalendar({ from: today, to, courseId });
  const subjects = new Map((upcoming.data?.subjects ?? []).map((s) => [s.id, s]));
  // Las de varios días que ya habían empezado se muestran hoy.
  const items = [...(upcoming.data?.items ?? [])]
    .map((entry) => ({ entry, day: entry.date < today ? today : entry.date }))
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) || (a.entry.time ?? '99').localeCompare(b.entry.time ?? '99'),
    );
  const dayLabel = (day: string) =>
    day === today
      ? t('calendar.upcoming.today')
      : day === addDays(today, 1)
        ? t('calendar.upcoming.tomorrow')
        : format.dayHeading(day);
  const weekLink = (day: string) => {
    const params = new URLSearchParams({ vista: 'semana', fecha: day });
    if (courseId) params.set('curso', courseId);
    return `/calendario?${params.toString()}`;
  };

  return (
    <section className="upcoming" aria-labelledby="upcoming-title">
      <h2 id="upcoming-title" className="upcoming__title">
        {t('calendar.upcoming.title')}
      </h2>
      {upcoming.isPending ? (
        <p role="status">{t('common.loading')}</p>
      ) : items.length === 0 ? (
        <p className="upcoming__empty">{t('calendar.upcoming.empty')}</p>
      ) : (
        <ol className="upcoming__list">
          {items.map(({ entry, day }) => {
            const Icon = ENTRY_ICONS[entry.type];
            const subject = entry.subjectId ? subjects.get(entry.subjectId) : undefined;
            const course = courseOf?.(entry);
            return (
              <li
                key={entry.id}
                className={`upcoming__item entry--${entry.type}${entry.done ? ' entry--done' : ''}`}
              >
                <span className="upcoming__when">
                  {dayLabel(day)}
                  {entry.time && ` · ${entry.time}`}
                </span>
                <span className="upcoming__type">
                  <Icon size={14} />
                  {t(`calendar.types.${entry.type}`)}
                </span>
                {course && (
                  <span className="upcoming__course">
                    <CourseTag course={course} />
                    <span className="visually-hidden">{course.name}</span>
                  </span>
                )}
                <Link className="upcoming__link" to={weekLink(day)}>
                  {entry.title}
                </Link>
                {entry.done && <span className="upcoming__done">{t('calendar.done.label')}</span>}
                {subject && (
                  <span className="upcoming__subject">
                    {!course && <SubjectDot color={subject.color} />}
                    {subject.name}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
