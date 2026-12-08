import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Notice } from '../../components/Notice';
import { useLegacyItems, useLoans } from './api';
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
  const proposed = useLegacyItems({ status: 'proposed' });
  const overdue = useLoans('overdue');
  const active = useLoans('active');
  const pending = (proposed.data?.pages.flatMap((page) => page.items) ?? []).filter(
    (item) => item.canManage,
  );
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

      <h2>{t('legacy.management.pending', { count: pending.length })}</h2>
      {proposed.isPending && <p role="status">{t('common.loading')}</p>}
      {proposed.isSuccess && pending.length === 0 && <p>{t('legacy.management.noPending')}</p>}
      {pending.length > 0 && (
        <ul className="legacy-grid" aria-label={t('legacy.management.pendingLabel')}>
          {pending.map((item) => (
            <ItemCard key={item.id} item={item} showStatus={false} level={3} />
          ))}
        </ul>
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
