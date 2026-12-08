import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Notice } from '../../components/Notice';
import { useStudentHistory } from './api';
import { ItemCard } from './ItemCard';
import { LegacyNav } from './LegacyNav';
import { LoanList, RequestList } from './LoanList';
import './legacy.css';

/** RF-L03: lo que un alumno ha donado, pedido y recibido, para evitar abusos. */
export function StudentHistoryPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const history = useStudentHistory(id);
  const name = history.data?.student.name;
  usePageTitle(name ? t('legacy.history.title', { name }) : t('legacy.management.title'));

  return (
    <div className="legacy">
      <p>
        <Link to="/legado/gestion">{t('legacy.history.back')}</Link>
      </p>
      <h1>{name ? t('legacy.history.title', { name }) : t('legacy.management.title')}</h1>
      <LegacyNav />
      {history.isPending && <p role="status">{t('common.loading')}</p>}
      {history.isError &&
        (history.error instanceof ApiError && history.error.status === 404 ? (
          <p>{t('legacy.history.notFound')}</p>
        ) : (
          <Notice tone="error" live="assertive">
            {errorMessage(t, history.error)}
          </Notice>
        ))}
      {history.isSuccess && (
        <>
          <h2>{t('legacy.history.loans')}</h2>
          {history.data.loans.length === 0 ? (
            <p>{t('legacy.history.none')}</p>
          ) : (
            <LoanList loans={history.data.loans} label={t('legacy.history.loans')} />
          )}
          <h2>{t('legacy.history.requests')}</h2>
          {history.data.requests.length === 0 ? (
            <p>{t('legacy.history.none')}</p>
          ) : (
            <RequestList requests={history.data.requests} label={t('legacy.history.requests')} />
          )}
          <h2>{t('legacy.history.donated')}</h2>
          {history.data.items.length === 0 ? (
            <p>{t('legacy.history.none')}</p>
          ) : (
            <ul className="legacy-grid" aria-label={t('legacy.history.donated')}>
              {history.data.items.map((item) => (
                <ItemCard key={item.id} item={item} showStatus level={3} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
