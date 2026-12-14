import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { SearchIcon } from '../../components/icons';
import { MAX_SEARCH_RESULTS, MIN_SEARCH_LENGTH, useEntrySearch, type Entry } from './api';
import type { CourseMark } from './course-mark';
import { EntryCard } from './EntryItem';
import { useDateFormat } from './format';

/** Espera tras la última tecla antes de preguntar al servidor. */
const DEBOUNCE_MS = 300;

interface Props {
  courseId: string | undefined;
  courseOf: (entry: Entry) => CourseMark | undefined;
  onOpen: (entry: Entry, subjectName: string | undefined) => void;
}

/**
 * Búsqueda por título en el curso académico actual (P1.4). Sin tildes ni mayúsculas: lo
 * resuelve el servidor. Respeta el filtro de curso del calendario.
 */
export function SearchPanel({ courseId, courseOf, onOpen }: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const inputId = useId();
  const hintId = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(text.trim());
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [text]);

  const active = query.length >= MIN_SEARCH_LENGTH;
  const search = useEntrySearch(active ? query : '', courseId);
  const items = active ? (search.data?.items ?? []) : [];
  const subjects = new Map((search.data?.subjects ?? []).map((s) => [s.id, s]));
  const subjectName = (entry: Entry) =>
    entry.subjectId ? subjects.get(entry.subjectId)?.name : undefined;
  const subjectColor = (entry: Entry) =>
    entry.subjectId ? subjects.get(entry.subjectId)?.color : undefined;

  let summary = '';
  if (active && search.data) {
    summary =
      items.length === 0
        ? t('calendar.search.none', { query })
        : items.length >= MAX_SEARCH_RESULTS
          ? t('calendar.search.tooMany', { count: items.length })
          : t('calendar.search.results', { count: items.length });
  }

  return (
    <div className="calendar-search">
      <form
        role="search"
        aria-label={t('calendar.search.label')}
        className="calendar-search__form"
        onSubmit={(event) => {
          // Enter busca ya, sin esperar.
          event.preventDefault();
          setQuery(text.trim());
        }}
      >
        <label htmlFor={inputId} className="calendar-search__label">
          <SearchIcon size={18} />
          <span>{t('calendar.search.label')}</span>
        </label>
        <input
          id={inputId}
          type="search"
          className="field__input calendar-search__input"
          value={text}
          maxLength={60}
          autoComplete="off"
          aria-describedby={hintId}
          placeholder={t('calendar.search.placeholder')}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <span id={hintId} className="visually-hidden">
          {t('calendar.search.hint')}
        </span>
      </form>

      <p role="status" className="calendar-search__status">
        {active && search.isError ? errorMessage(t, search.error) : summary}
      </p>

      {items.length > 0 && (
        <ul
          className="calendar-search__results"
          aria-label={t('calendar.search.resultsLabel')}
          aria-busy={search.isFetching || undefined}
        >
          {items.map((entry) => (
            <li key={entry.id} className="calendar-search__result">
              <span className="calendar-search__date">{format.short(entry.date)}</span>
              <EntryCard
                entry={entry}
                subjectName={subjectName(entry)}
                subjectColor={subjectColor(entry)}
                course={courseOf(entry)}
                onOpen={(opened) => {
                  onOpen(opened, subjectName(opened));
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
