import { useTranslation } from 'react-i18next';
import { usePageTitle } from '../usePageTitle';

export type PageTitleKey =
  'nav.calendar' | 'nav.workload' | 'nav.myCourse' | 'nav.admin' | 'nav.settings';

/** Página provisional para las pantallas que llegan en las fases siguientes. */
export function PlaceholderPage({ titleKey }: { titleKey: PageTitleKey }) {
  const { t } = useTranslation();
  const title = t(titleKey);
  usePageTitle(title);
  return (
    <>
      <h1>{title}</h1>
      <p>{t('common.comingSoon')}</p>
    </>
  );
}
