import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { EntryType } from './api';
import { SubjectDot } from './EntryItem';
import { ENTRY_ICONS } from './model';

const TYPES: EntryType[] = ['exam', 'assignment', 'event'];

interface Props {
  subjects: readonly { id: string; name: string; color: number }[];
}

/**
 * Leyenda bajo el calendario: la forma de cada tipo (examen relleno, entrega suave, evento con
 * contorno) y el color de cada asignatura que aparece en lo que se ve.
 */
export function CalendarLegend({ subjects }: Props) {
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
