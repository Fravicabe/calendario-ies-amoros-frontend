import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePageTitle } from '../../app/usePageTitle';
import { ThemeSelector } from '../../theme/ThemeSelector';

// El idioma y el enlace iCal llegan en T029.
export function SettingsPage() {
  const { t } = useTranslation();
  usePageTitle(t('nav.settings'));
  return (
    <>
      <h1>{t('nav.settings')}</h1>
      <h2>{t('settings.appearance')}</h2>
      <ThemeSelector />
      <h2>{t('settings.security')}</h2>
      <p>
        <Link to="/preferencias/contrasena">{t('settings.changePassword')}</Link>
      </p>
    </>
  );
}
