import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { FoldableList } from '../../components/FoldableList';
import { Notice } from '../../components/Notice';
import { useSession } from '../auth/session';
import {
  LEGACY_STATUSES,
  useAllLegacyItems,
  useLegacyRanking,
  type CatalogFilters,
  type LegacyStatus,
} from './api';
import { groupByCourse } from './group-by-course';
import { ItemCard } from './ItemCard';
import { LegacyNav } from './LegacyNav';
import './legacy.css';

const ALL = 'all';

function readStatus(value: string | null): LegacyStatus | undefined {
  if (value === ALL) return undefined;
  return LEGACY_STATUSES.find((status) => status === value) ?? 'available';
}

/**
 * Catálogo de Legado: lo que hay disponible, en bloques plegables por curso (como las listas
 * del panel), con buscador y filtro por curso. El profesorado ve también los demás estados
 * (pendientes de aprobar, prestados…) con su filtro.
 */
export function CatalogPage() {
  const { t } = useTranslation();
  usePageTitle(t('legacy.catalog.title'));
  const ids = { course: useId(), status: useId() };
  const session = useSession();
  const auth = session.data?.status === 'authenticated' ? session.data : null;
  const isStudent = auth?.user.role === 'student';
  const [params, setParams] = useSearchParams();

  const statusParam = isStudent ? 'available' : (params.get('estado') ?? 'available');
  const filters: CatalogFilters = {
    ...(params.get('curso') ? { courseId: params.get('curso') ?? '' } : {}),
  };
  const status = readStatus(statusParam);
  if (status) filters.status = status;
  const items = useAllLegacyItems(filters);
  const list = items.items;

  const setParam = (name: string, value: string) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className="legacy">
      <h1>{t('legacy.catalog.title')}</h1>
      <p className="legacy__intro">{t('legacy.catalog.intro')}</p>
      <LegacyNav />
      {isStudent && (
        <p>
          <Link className="btn btn--primary" to="/legado/nuevo">
            {t('legacy.catalog.propose')}
          </Link>
        </p>
      )}
      <div className="legacy-filters">
        {auth && auth.courses.length > 0 && (
          <div className="field">
            <label htmlFor={ids.course} className="field__label">
              {t('legacy.catalog.course')}
            </label>
            <select
              id={ids.course}
              className="field__input"
              value={params.get('curso') ?? ''}
              onChange={(event) => {
                setParam('curso', event.target.value);
              }}
            >
              <option value="">{t('legacy.catalog.allCourses')}</option>
              {auth.courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {!isStudent && (
          <div className="field">
            <label htmlFor={ids.status} className="field__label">
              {t('legacy.catalog.status')}
            </label>
            <select
              id={ids.status}
              className="field__input"
              value={statusParam}
              onChange={(event) => {
                setParam('estado', event.target.value === 'available' ? '' : event.target.value);
              }}
            >
              {LEGACY_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(`legacy.statuses.${value}`)}
                </option>
              ))}
              <option value={ALL}>{t('legacy.catalog.allStatuses')}</option>
            </select>
          </div>
        )}
      </div>
      {items.isPending && <p role="status">{t('common.loading')}</p>}
      {items.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, items.error)}
        </Notice>
      )}
      {items.complete && list.length === 0 && <p role="status">{t('legacy.catalog.empty')}</p>}
      {items.complete && list.length > 0 && (
        <FoldableList
          storageKey="legacy-catalog"
          searchLabel={t('legacy.catalog.search')}
          listLabel={t('legacy.catalog.listLabel')}
          listClassName="legacy-grid"
          groups={groupByCourse(list, t('legacy.catalog.otherCourses'))}
          itemKey={(item) => item.id}
          searchText={(item) => [item.name, item.subjectName, item.description].join(' ')}
          renderItem={(item) => <ItemCard item={item} showStatus={!isStudent} level={3} />}
        />
      )}
      <Ranking />
    </div>
  );
}

/** RF-L06: las 3 promociones que más han donado; nunca se ve quién va detrás. */
function Ranking() {
  const { t } = useTranslation();
  const ranking = useLegacyRanking();
  if (!ranking.isSuccess || ranking.data.length === 0) return null;
  return (
    <section aria-labelledby="legacy-ranking" className="legacy-ranking">
      <h2 id="legacy-ranking">{t('legacy.ranking.title')}</h2>
      <ol>
        {ranking.data.map((entry) => (
          <li key={`${entry.courseName}-${entry.academicYear}`}>
            <span className="legacy-ranking__position" aria-hidden="true">
              {entry.position}
            </span>
            <span>
              <strong>
                {t('legacy.ranking.promotion', {
                  course: entry.courseName,
                  year: entry.academicYear,
                })}
              </strong>
              <span className="legacy-choice__hint">
                {t('legacy.ranking.donated', { count: entry.donated })}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
