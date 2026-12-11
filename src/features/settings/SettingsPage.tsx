import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePageTitle } from '../../app/usePageTitle';
import { ThemeSelector } from '../../theme/ThemeSelector';
import { useSession } from '../auth/session';
import { IcalSection } from './IcalSection';
import { TwoFactorSection } from './TwoFactorSection';
import { TWO_FACTOR_UI } from './feature-flags';
import './settings.css';

/** Ajustes de la cuenta: apariencia, «Añadir a mi calendario» y contraseña. El idioma está en la cabecera. */
export function SettingsPage() {
  const { t } = useTranslation();
  usePageTitle(t('nav.settings'));
  const session = useSession();
  // La verificación en dos pasos es para el personal: el alumnado no administra nada.
  const staff = session.data?.status === 'authenticated' && session.data.user.role !== 'student';
  return (
    <>
      <h1>{t('nav.settings')}</h1>
      <h2>{t('settings.appearance')}</h2>
      <ThemeSelector />
      <IcalSection />
      <h2>{t('settings.security')}</h2>
      <p>
        <Link to="/ajustes/contrasena">{t('settings.changePassword')}</Link>
      </p>
      {TWO_FACTOR_UI && staff && <TwoFactorSection />}
    </>
  );
}
