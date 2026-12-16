import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon } from '../../components/icons';
import {
  ALL_PARAM,
  checkedIds,
  MINE_PARAM,
  toParam,
  type SubjectOption,
  type SubjectSelection,
} from './subject-selection';

interface Props {
  subjects: readonly SubjectOption[];
  /** Asignaturas del curso que imparte la persona; vacío si no imparte ninguna. */
  mine: readonly string[];
  value: SubjectSelection;
  /**
   * Recibe cómo calcular el nuevo `?asignatura=` (`todas`, `mias` o ids separados por comas)
   * a partir de la selección vigente: así dos clics seguidos no se pisan.
   */
  onChange: (next: (current: SubjectSelection) => string) => void;
}

/**
 * Filtro de asignaturas de un curso con casillas, para ver dos o tres a la vez. Arriba, los
 * atajos «Todas» y «Mis asignaturas». Es un botón que despliega un panel (patrón
 * «disclosure», como el menú de la cuenta): se recorre con Tab y se cierra con Escape.
 */
export function SubjectFilter({ subjects, mine, value, onChange }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const labelId = useId();
  const valueId = useId();
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: Event) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('focusin', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('focusin', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const checked = checkedIds(value, mine);
  const summary =
    value.kind === 'all'
      ? t('calendar.filters.allSubjects')
      : value.kind === 'mine'
        ? t('calendar.filters.mySubjects')
        : checked.length === 1
          ? (subjects.find((s) => s.id === checked[0])?.name ?? '')
          : t('calendar.filters.someSubjects', { count: checked.length });

  return (
    <div className="calendar-filter subject-filter" ref={rootRef}>
      <span id={labelId} className="calendar-filter__label">
        {t('calendar.filters.subject')}
      </span>
      <button
        ref={buttonRef}
        type="button"
        className="field__input subject-filter__button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-labelledby={`${labelId} ${valueId}`}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span id={valueId}>{summary}</span>
        <ChevronDownIcon size={16} />
      </button>
      <div id={panelId} className="subject-filter__panel" hidden={!open}>
        <div className="subject-filter__shortcuts">
          <button
            type="button"
            className="subject-filter__shortcut"
            aria-pressed={value.kind === 'all'}
            onClick={() => {
              onChange(() => ALL_PARAM);
            }}
          >
            {t('calendar.filters.allSubjects')}
          </button>
          {mine.length > 0 && (
            <button
              type="button"
              className="subject-filter__shortcut"
              aria-pressed={value.kind === 'mine'}
              onClick={() => {
                onChange(() => MINE_PARAM);
              }}
            >
              {t('calendar.filters.mySubjects')}
            </button>
          )}
        </div>
        <fieldset className="subject-filter__list">
          <legend className="visually-hidden">{t('calendar.filters.chooseSubjects')}</legend>
          {subjects.map((subject) => (
            <label key={subject.id} className="subject-filter__option">
              <input
                type="checkbox"
                checked={checked.includes(subject.id)}
                onChange={(event) => {
                  const on = event.target.checked;
                  onChange((current) => {
                    const before = checkedIds(current, mine);
                    const ids = on
                      ? [...before.filter((id) => id !== subject.id), subject.id]
                      : before.filter((id) => id !== subject.id);
                    return toParam(ids, subjects, mine);
                  });
                }}
              />
              {subject.name}
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
