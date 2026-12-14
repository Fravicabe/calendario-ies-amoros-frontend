import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Entry } from './api';
import type { CourseMark } from './course-mark';
import { monthWeeks } from './dates';
import { EntryChip } from './EntryItem';
import { useDateFormat } from './format';
import type { DayInfo } from './model';

interface Props {
  anchor: string;
  today: string;
  byDay: Map<string, Entry[]>;
  dayInfo: (day: string) => DayInfo;
  subjectName: (entry: Entry) => string | undefined;
  subjectColor?: ((entry: Entry) => number | undefined) | undefined;
  courseOf: (entry: Entry) => CourseMark | undefined;
  onOpen: (entry: Entry) => void;
  /** Si se da, el profesorado puede arrastrar sus entradas a otro día. */
  onMove?: ((entry: Entry, day: string) => void) | undefined;
}

/**
 * Mes en una tabla de verdad: el lector de pantalla anuncia el día de la semana (cabecera de
 * columna) y la fecha completa de cada celda. Los días de otro mes se ven atenuados.
 */
export function MonthView({
  anchor,
  today,
  byDay,
  dayInfo,
  subjectName,
  subjectColor,
  courseOf,
  onOpen,
  onMove,
}: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const [dragging, setDragging] = useState<Entry | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const weeks = monthWeeks(anchor);
  const month = anchor.slice(0, 7);
  return (
    <table className="month">
      <caption className="visually-hidden">
        {t('calendar.monthCaption', { month: format.month(anchor) })}
      </caption>
      <thead>
        <tr>
          {(weeks[0] ?? []).map((day) => (
            <th key={day} scope="col">
              <abbr title={format.weekdayLong(day)}>{format.weekdayNarrow(day)}</abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0]}>
            {week.map((day) => {
              const entries = byDay.get(day) ?? [];
              const info = dayInfo(day);
              const classes = [
                'month__day',
                day.slice(0, 7) === month ? '' : 'month__day--other',
                info.lective ? '' : 'month__day--off',
                day === today ? 'month__day--today' : '',
                dragging && over === day ? 'month__day--drop' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <td
                  key={day}
                  className={classes}
                  aria-current={day === today ? 'date' : undefined}
                  onDragOver={
                    dragging
                      ? (event) => {
                          event.preventDefault();
                          event.dataTransfer.dropEffect = 'move';
                          setOver(day);
                        }
                      : undefined
                  }
                  onDrop={
                    dragging
                      ? (event) => {
                          event.preventDefault();
                          const entry = dragging;
                          setDragging(null);
                          setOver(null);
                          if (day !== entry.date) onMove?.(entry, day);
                        }
                      : undefined
                  }
                >
                  <div className="month__head">
                    <span className="month__number" aria-hidden="true">
                      {format.dayNumber(day)}
                    </span>
                    <span className="visually-hidden">{format.full(day)}</span>
                    {day === today && <span className="month__today">{t('calendar.today')}</span>}
                  </div>
                  {!info.lective && info.name && <p className="month__off-name">{info.name}</p>}
                  {entries.length > 0 && (
                    <ul className="month__entries">
                      {entries.map((entry) => (
                        <li key={entry.id}>
                          <EntryChip
                            entry={entry}
                            subjectName={subjectName(entry)}
                            subjectColor={subjectColor?.(entry)}
                            course={courseOf(entry)}
                            onOpen={onOpen}
                            onDragStart={entry.canEdit && onMove ? setDragging : undefined}
                            onDragEnd={() => {
                              setDragging(null);
                              setOver(null);
                            }}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
