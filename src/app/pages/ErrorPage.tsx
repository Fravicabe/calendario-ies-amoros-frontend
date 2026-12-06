import { useTranslation } from 'react-i18next';
import { usePageTitle } from '../usePageTitle';

export function ErrorPage({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  usePageTitle(t('errors.generic.title'));
  return (
    <div role="alert">
      <h1>{t('errors.generic.title')}</h1>
      <p>{t('errors.generic.body')}</p>
      <button type="button" onClick={onRetry}>
        {t('errors.generic.retry')}
      </button>
    </div>
  );
}
