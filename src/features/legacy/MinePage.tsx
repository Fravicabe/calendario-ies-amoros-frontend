import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { useCancelRequest, useLegacyMe } from './api';
import { ItemCard } from './ItemCard';
import { LegacyNav } from './LegacyNav';
import { LoanList, RequestList } from './LoanList';
import './legacy.css';

/** «Mis cosas»: mis peticiones con su puesto en la cola, mis préstamos y lo que he donado. */
export function MinePage() {
  const { t } = useTranslation();
  usePageTitle(t('legacy.mine.title'));
  const me = useLegacyMe();
  const cancel = useCancelRequest();

  return (
    <div className="legacy">
      <h1>{t('legacy.mine.title')}</h1>
      <LegacyNav />
      {me.isPending && <p role="status">{t('common.loading')}</p>}
      {me.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, me.error)}
        </Notice>
      )}
      {me.isSuccess && (
        <>
          {me.data.overdue && (
            <Notice tone="warning" title={t('legacy.mine.overdueTitle')}>
              {t('legacy.request.blocked.overdue')}
            </Notice>
          )}
          <p>
            {t('legacy.mine.limits', {
              loans: me.data.activeLoans,
              maxLoans: me.data.maxActiveLoans,
              requests: me.data.pendingRequests,
              maxRequests: me.data.maxPendingRequests,
            })}
          </p>

          <h2>{t('legacy.mine.requests')}</h2>
          {me.data.requests.length === 0 ? (
            <p>
              {t('legacy.mine.noRequests')} <Link to="/legado">{t('legacy.nav.catalog')}</Link>
            </p>
          ) : (
            <RequestList
              requests={me.data.requests}
              label={t('legacy.mine.requests')}
              renderAction={(request) => (
                <Button
                  variant="secondary"
                  busy={cancel.isPending && cancel.variables === request.id}
                  onClick={() => {
                    cancel.mutate(request.id);
                  }}
                >
                  {t('legacy.request.cancel')}{' '}
                  <span className="visually-hidden">{request.item.name}</span>
                </Button>
              )}
            />
          )}
          {cancel.isError && (
            <Notice tone="error" live="assertive">
              {errorMessage(t, cancel.error)}
            </Notice>
          )}

          <h2>{t('legacy.mine.loans')}</h2>
          {me.data.loans.length === 0 ? (
            <p>{t('legacy.mine.noLoans')}</p>
          ) : (
            <LoanList loans={me.data.loans} label={t('legacy.mine.loans')} />
          )}

          <h2>{t('legacy.mine.proposals')}</h2>
          {me.data.items.length === 0 ? (
            <p>
              {t('legacy.mine.empty')} <Link to="/legado/nuevo">{t('legacy.catalog.propose')}</Link>
            </p>
          ) : (
            <ul className="legacy-grid" aria-label={t('legacy.mine.proposals')}>
              {me.data.items.map((item) => (
                <ItemCard key={item.id} item={item} showStatus level={3} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
