import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { useLegacyItems } from './api';
import { ItemCard } from './ItemCard';
import { LegacyNav } from './LegacyNav';
import './legacy.css';

/** «Mis cosas»: lo que he propuesto y en qué estado está. */
export function MinePage() {
  const { t } = useTranslation();
  usePageTitle(t('legacy.mine.title'));
  const items = useLegacyItems({ mine: true });
  const list = items.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="legacy">
      <h1>{t('legacy.mine.title')}</h1>
      <LegacyNav />
      <h2>{t('legacy.mine.proposals')}</h2>
      {items.isPending && <p role="status">{t('common.loading')}</p>}
      {items.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, items.error)}
        </Notice>
      )}
      {items.isSuccess && list.length === 0 && (
        <p>
          {t('legacy.mine.empty')} <Link to="/legado/nuevo">{t('legacy.catalog.propose')}</Link>
        </p>
      )}
      {list.length > 0 && (
        <ul className="legacy-grid legacy-grid--nested" aria-label={t('legacy.mine.proposals')}>
          {list.map((item) => (
            <ItemCard key={item.id} item={item} showStatus level={3} />
          ))}
        </ul>
      )}
      {items.hasNextPage && (
        <p>
          <Button
            variant="secondary"
            busy={items.isFetchingNextPage}
            onClick={() => {
              void items.fetchNextPage();
            }}
          >
            {t('legacy.catalog.more')}
          </Button>
        </p>
      )}
    </div>
  );
}
