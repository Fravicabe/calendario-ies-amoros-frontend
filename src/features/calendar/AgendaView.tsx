import { useTranslation } from 'react-i18next';
import type { Entry } from './api';
import type { CourseMark } from './course-mark';
import { EntryCard } from './EntryItem';
import { useDateFormat } from './format';
import type { DayInfo } from './model';

interface Props {
  days: string[];
  today: string;
  byDay: Map<string, Entry[]>;
  dayInfo: (day: string) => DayInfo;
  /** Semana: se ven todos los días. Lista: solo los que tienen algo. */
  showEmptyDays: boolean;
  emptyText: string;
  subjectName: (entry: Entry) => string | undefined;
  subjectColor?: ((entry: Entry) => number | undefined) | undefined;
  courseOf: (entry: Entry) => CourseMark | undefined;
  onOpen: (entry: Entry) => void;
}

/** Días uno debajo de otro, con todos los datos de cada entrada. Es la vista para móvil. */
export function AgendaView({
  days,
  today,
  byDay,
  dayInfo,
  showEmptyDays,
  emptyText,
  subjectName,
  subjectColor,
  courseOf,
  onOpen,
}: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const visible = showEmptyDays ? days : days.filter((day) => (byDay.get(day) ?? []).length > 0);
  if (visible.length === 0) return <p className="agenda__empty">{emptyText}</p>;
  return (
    <ol className="agenda">
      {visible.map((day) => {
        const entries = byDay.get(day) ?? [];
        const info = dayInfo(day);
        return (
          <li
            key={day}
            className={['agenda__day', info.lective ? '' : 'agenda__day--off']
              .filter(Boolean)
              .join(' ')}
            aria-current={day === today ? 'date' : undefined}
          >
            <h3 className="agenda__heading">
              {format.dayHeading(day)}
              {day === today && (
                <>
                  {' '}
                  <span className="agenda__today">{t('calendar.today')}</span>
                </>
              )}
              {!info.lective && (
                <>
                  {' '}
                  <span className="agenda__off">{info.name ?? t('calendar.noClasses')}</span>
                </>
              )}
            </h3>
            {entries.length === 0 ? (
              <p className="agenda__nothing">{t('calendar.nothingThisDay')}</p>
            ) : (
              <ul className="agenda__entries">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <EntryCard
                      entry={entry}
                      subjectName={subjectName(entry)}
                      subjectColor={subjectColor?.(entry)}
                      course={courseOf(entry)}
                      onOpen={onOpen}
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
