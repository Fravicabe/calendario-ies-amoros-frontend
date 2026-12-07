import { useTranslation } from 'react-i18next';
import { SuccessIcon } from '../../components/icons';
import type { Entry } from './api';
import { useDateFormat } from './format';
import { ENTRY_ICONS } from './model';

interface Props {
  entry: Entry;
  subjectName?: string | undefined;
  courseName?: string | undefined;
  onOpen: (entry: Entry) => void;
  /** Solo en el mes: permite arrastrar la entrada a otro día. */
  onDragStart?: ((entry: Entry) => void) | undefined;
  onDragEnd?: (() => void) | undefined;
}

/**
 * Entrada compacta para la vista de mes: icono, color y título. El tipo y la asignatura van
 * en el nombre accesible, así que el color nunca es la única pista.
 */
export function EntryChip({ entry, subjectName, onOpen, onDragStart, onDragEnd }: Props) {
  const { t } = useTranslation();
  const Icon = ENTRY_ICONS[entry.type];
  return (
    <button
      type="button"
      className={`entry-chip entry--${entry.type}${entry.done ? ' entry--done' : ''}`}
      draggable={onDragStart ? true : undefined}
      title={onDragStart ? t('calendar.move.dragHint') : undefined}
      onDragStart={
        onDragStart
          ? (event) => {
              event.dataTransfer.setData('text/plain', entry.id);
              event.dataTransfer.effectAllowed = 'move';
              onDragStart(entry);
            }
          : undefined
      }
      onDragEnd={onDragEnd}
      onClick={() => {
        onOpen(entry);
      }}
    >
      <Icon size={14} />
      <span className="visually-hidden">{t(`calendar.types.${entry.type}`)}</span>{' '}
      {entry.done && (
        <>
          <span className="visually-hidden">{t('calendar.done.label')}</span>{' '}
        </>
      )}
      <span className="entry-chip__title">{entry.title}</span>
      {subjectName && (
        <>
          {' '}
          <span className="visually-hidden">{`· ${subjectName}`}</span>
        </>
      )}
    </button>
  );
}

/** Entrada con todos sus datos, para las vistas de semana y de lista. */
export function EntryCard({ entry, subjectName, courseName, onOpen }: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const Icon = ENTRY_ICONS[entry.type];
  const meta = [
    subjectName,
    courseName,
    entry.time ? t('calendar.at', { time: entry.time }) : undefined,
    entry.endDate !== entry.date
      ? t('calendar.multiDay', { from: format.short(entry.date), to: format.short(entry.endDate) })
      : undefined,
  ].filter(Boolean);
  return (
    <button
      type="button"
      className={`entry-card entry--${entry.type}${entry.done ? ' entry--done' : ''}`}
      onClick={() => {
        onOpen(entry);
      }}
    >
      <span className="entry-card__icon">
        <Icon size={18} />
      </span>
      <span className="entry-card__body">
        {/* Los espacios separan las partes en el nombre accesible; en la rejilla no se ven. */}
        <span className="entry-card__type">{t(`calendar.types.${entry.type}`)}</span>{' '}
        {entry.done && (
          <>
            <span className="entry-card__done">
              <SuccessIcon size={14} />
              {t('calendar.done.label')}
            </span>{' '}
          </>
        )}
        <span className="entry-card__title">{entry.title}</span>{' '}
        {meta.length > 0 && <span className="entry-card__meta">{meta.join(' · ')}</span>}
      </span>
    </button>
  );
}
