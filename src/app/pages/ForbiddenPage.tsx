import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePageTitle } from '../usePageTitle';

export function ForbiddenPage() {
  const { t } = useTranslation();
  usePageTitle(t('errors.forbidden.title'));
  return (
    <>
      <h1>{t('errors.forbidden.title')}</h1>
      <p>{t('errors.forbidden.body')}</p>
      <Link to="/calendario">{t('errors.backToCalendar')}</Link>
    </>
  );
}
