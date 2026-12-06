import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { WarningIcon } from '../../components/icons';
import { useDateFormat } from '../calendar/format';
import type { Workload } from './api';
import { busyWeeks, weight } from './model';

interface Props {
  data: Workload;
  courseId: string;
  counts: (load: { exams: number; assignments: number }) => string;
}

/**
 * P3.5: el alumnado ve qué semanas vienen más cargadas. Por defecto solo esas; se pueden
 * ver todas. Cada semana lleva al calendario y dice con texto por qué destaca.
 */
export function StudentWeeks({ data, courseId, counts }: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const [showAll, setShowAll] = useState(false);
  const busy = busyWeeks(data);
  const max = Math.max(1, ...data.weeks.map(weight));
  const weeks = showAll ? data.weeks : data.weeks.filter((w) => busy.has(w.week));

  return (
    <section className="student-weeks" aria-labelledby="student-weeks-title">
      <div className="student-weeks__head">
        <h2 id="student-weeks-title">
          {showAll ? t('workload.student.allTitle') : t('workload.student.busyTitle')}
        </h2>
        <button
          type="button"
          className="link-button"
          aria-pressed={showAll}
          onClick={() => {
            setShowAll((value) => !value);
          }}
        >
          {t('workload.student.showAll', { count: data.weeks.length })}
        </button>
      </div>
      {weeks.length === 0 ? (
        <p>{t('workload.student.none')}</p>
      ) : (
        <ol className="student-weeks__list">
          {weeks.map((week) => {
            const loadedDays = data.days.filter(
              (d) => d.loaded && d.date >= week.start && d.date <= week.end,
            );
            const highlighted = busy.has(week.week);
            return (
              <li
                key={week.week}
                className={highlighted ? 'student-week student-week--busy' : 'student-week'}
              >
                <Link
                  className="student-week__range"
                  to={`/calendario?vista=semana&fecha=${week.start}&curso=${courseId}`}
                >
                  {format.range(week.start, week.end)}
                </Link>
                <span className="student-week__counts">{counts(week)}</span>
                <span className="student-week__bar" aria-hidden="true">
                  <span style={{ inlineSize: `${String((weight(week) / max) * 100)}%` }} />
                </span>
                {week.overloaded && (
                  <strong className="student-week__flag">
                    <WarningIcon size={14} />
                    {t('workload.overLimit', { max: data.limits.maxExamsPerWeek })}
                  </strong>
                )}
                {loadedDays.length > 0 && (
                  <strong className="student-week__flag">
                    <WarningIcon size={14} />
                    {t('workload.student.loadedDays', {
                      days: loadedDays.map((d) => format.weekdayLong(d.date)).join(', '),
                    })}
                  </strong>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
