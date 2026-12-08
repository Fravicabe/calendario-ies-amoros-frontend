import { Fragment, useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { ChevronDownIcon } from './icons';
import { normalizeSearch } from './normalize-search';
import { TextField } from './TextField';
import './components.css';

export interface FoldGroup<T> {
  id: string;
  title: string;
  items: T[];
}

interface Props<T> {
  /** Identifica la lista para recordar qué grupos se dejaron abiertos. */
  storageKey: string;
  /** Etiqueta del buscador ("Buscar asignaturas"). */
  searchLabel: string;
  /** Nombre accesible de la lista. */
  listLabel: string;
  groups: FoldGroup<T>[];
  itemKey: (item: T) => string;
  /** Texto en el que busca el buscador (nombre, curso, profesorado...). */
  searchText: (item: T) => string;
  /** Un elemento de la lista: debe devolver un `<li>`. */
  renderItem: (item: T) => ReactNode;
  /** Con pocos grupos se muestran abiertos de entrada. */
  openByDefaultUpTo?: number;
  /** Nivel del título de cada grupo: 3 si la lista va bajo un subtítulo de la página. */
  headingLevel?: 2 | 3;
  /** Clase de la lista de cada grupo (por defecto, la lista de fichas del panel). */
  listClassName?: string;
}

function loadOpen(key: string): Set<string> | null {
  try {
    const raw = window.localStorage.getItem(`fold:${key}`);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === 'string')) : null;
  } catch {
    return null;
  }
}

function saveOpen(key: string, open: Set<string>) {
  try {
    window.localStorage.setItem(`fold:${key}`, JSON.stringify([...open]));
  } catch {
    // Sin almacenamiento: simplemente no se recuerda.
  }
}

/**
 * Lista larga en grupos plegables (por ejemplo, por curso) con buscador. Al buscar se abren
 * solos los grupos con resultados. Los botones de desplegar son nativos y llevan
 * `aria-expanded`, y el número de resultados se anuncia a los lectores de pantalla.
 */
export function FoldableList<T>({
  storageKey,
  searchLabel,
  listLabel,
  groups,
  itemKey,
  searchText,
  renderItem,
  openByDefaultUpTo = 3,
  headingLevel = 2,
  listClassName = 'course-list',
}: Props<T>) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  const { t } = useTranslation();
  const baseId = useId();
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState(() => loadOpen(storageKey));
  const needle = normalizeSearch(query);
  const searching = needle.length > 0;

  const defaultOpen = groups.length <= openByDefaultUpTo;
  const isOpen = (id: string) => (saved ? saved.has(id) : defaultOpen);

  const visible = groups
    .map((group) => {
      if (!searching) return group;
      // Si el nombre del grupo coincide, se enseña entero.
      if (normalizeSearch(group.title).includes(needle)) return group;
      return {
        ...group,
        items: group.items.filter((i) => normalizeSearch(searchText(i)).includes(needle)),
      };
    })
    .filter((group) => !searching || group.items.length > 0);
  const total = visible.reduce((sum, group) => sum + group.items.length, 0);

  const update = (next: Set<string>) => {
    setSaved(next);
    saveOpen(storageKey, next);
  };
  const toggle = (id: string) => {
    const next = new Set(saved ?? (defaultOpen ? groups.map((g) => g.id) : []));
    if (!next.delete(id)) next.add(id);
    update(next);
  };

  return (
    <div className="foldable">
      <div className="foldable__tools">
        <TextField
          type="search"
          label={searchLabel}
          value={query}
          autoComplete="off"
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        {!searching && groups.length > 1 && (
          <div className="foldable__all">
            <Button
              variant="secondary"
              onClick={() => {
                update(new Set(groups.map((g) => g.id)));
              }}
            >
              {t('foldable.openAll')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                update(new Set());
              }}
            >
              {t('foldable.closeAll')}
            </Button>
          </div>
        )}
      </div>
      <p aria-live="polite" className="foldable__status">
        {searching ? t('foldable.results', { count: total }) : ''}
      </p>
      <div role="group" aria-label={listLabel} className="foldable__groups">
        {visible.map((group) => {
          const open = searching || isOpen(group.id);
          const panelId = `${baseId}-${group.id}`;
          return (
            <section key={group.id} className="foldable__group">
              <Heading className="foldable__heading">
                <button
                  type="button"
                  className="foldable__toggle"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => {
                    if (!searching) toggle(group.id);
                  }}
                >
                  <span className="foldable__chevron" aria-hidden="true">
                    <ChevronDownIcon size={20} />
                  </span>
                  <span className="foldable__title">{group.title}</span>{' '}
                  <span className="foldable__count">
                    {t('foldable.count', { count: group.items.length })}
                  </span>
                </button>
              </Heading>
              <ul id={panelId} className={`${listClassName} foldable__items`} hidden={!open}>
                {group.items.map((item) => (
                  <Fragment key={itemKey(item)}>{renderItem(item)}</Fragment>
                ))}
              </ul>
            </section>
          );
        })}
        {searching && total === 0 && <p>{t('foldable.noResults')}</p>}
      </div>
    </div>
  );
}
