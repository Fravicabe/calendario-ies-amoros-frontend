import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { FoldableList } from '../../components/FoldableList';
import { Notice } from '../../components/Notice';
import { useAllLegacyItems, useLegacyStats, useLoans } from './api';
import { groupByCourse } from './group-by-course';
import { ItemCard } from './ItemCard';
import { LegacyNav } from './LegacyNav';
import { LoanList } from './LoanList';
import './legacy.css';

/**
 * Gestión de Legado (RF-L03): lo pendiente de aprobar que me toca, los préstamos vencidos y
 * los activos. Cada nombre lleva al historial del alumno.
 */
export function ManagementPage() {
  const { t } = useTranslation();
  usePageTitle(t('legacy.management.title'));
  const proposed = useAllLegacyItems({ status: 'proposed' });
  const overdue = useLoans('overdue');
  const active = useLoans('active');
  const pending = proposed.items.filter((item) => item.canManage);
  const onTime = (active.data ?? []).filter((loan) => !loan.overdue);

  return (
    <div className="legacy">
      <h1>{t('legacy.management.title')}</h1>
      <LegacyNav />
      {[proposed, overdue, active].map(
        (query, index) =>
          query.isError && (
            <Notice key={index} tone="error" live="assertive">
              {errorMessage(t, query.error)}
            </Notice>
          ),
      )}

      <Figures />

      <h2>{t('legacy.management.pending', { count: pending.length })}</h2>
      {proposed.isPending && <p role="status">{t('common.loading')}</p>}
      {proposed.isSuccess && pending.length === 0 && <p>{t('legacy.management.noPending')}</p>}
      {pending.length > 0 && (
        <FoldableList
          storageKey="legacy-pending"
          searchLabel={t('legacy.management.searchPending')}
          listLabel={t('legacy.management.pendingLabel')}
          listClassName="legacy-grid"
          headingLevel={3}
          groups={groupByCourse(pending, t('legacy.catalog.otherCourses'))}
          itemKey={(item) => item.id}
          searchText={(item) => [item.name, item.subjectName, item.donor?.name ?? ''].join(' ')}
          renderItem={(item) => <ItemCard item={item} showStatus={false} level={4} />}
        />
      )}

      <h2>{t('legacy.management.overdue', { count: overdue.data?.length ?? 0 })}</h2>
      {overdue.isPending && <p role="status">{t('common.loading')}</p>}
      {overdue.isSuccess && overdue.data.length === 0 && <p>{t('legacy.management.noOverdue')}</p>}
      {overdue.isSuccess && overdue.data.length > 0 && (
        <LoanList loans={overdue.data} label={t('legacy.management.overdueLabel')} showStudent />
      )}

      <h2>{t('legacy.management.active', { count: onTime.length })}</h2>
      {active.isPending && <p role="status">{t('common.loading')}</p>}
      {active.isSuccess && onTime.length === 0 && <p>{t('legacy.management.noActive')}</p>}
      {onTime.length > 0 && (
        <LoanList loans={onTime} label={t('legacy.management.activeLabel')} showStudent />
      )}
    </div>
  );
}

/** RF-L04: cifras agregadas, sin nombres. */
function Figures() {
  const { t, i18n } = useTranslation();
  const stats = useLegacyStats();
  if (!stats.isSuccess) return null;
  const money = new Intl.NumberFormat(i18n.language, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });
  const figures = [
    ['donated', String(stats.data.donated)],
    ['available', String(stats.data.available)],
    ['handedOver', String(stats.data.handedOver)],
    ['activeLoans', String(stats.data.activeLoans)],
    ['overdueLoans', String(stats.data.overdueLoans)],
    ['savings', money.format(stats.data.savingsCents / 100)],
  ] as const;
  return (
    <section aria-labelledby="legacy-figures">
      <h2 id="legacy-figures">{t('legacy.figures.title')}</h2>
      <dl className="legacy-figures">
        {figures.map(([key, value]) => (
          <div key={key} className="legacy-figure">
            <dt>{t(`legacy.figures.${key}`)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="field__hint">{t('legacy.figures.savingsHint')}</p>
    </section>
  );
}
