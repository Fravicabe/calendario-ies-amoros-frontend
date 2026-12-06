import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';
import type { LoginRedirectState } from '../../app/RequireAuth';
import { usePageTitle } from '../../app/usePageTitle';
import { useSession } from './session';

// El formulario de inicio de sesión llega en T013.
export function LoginPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const session = useSession();
  usePageTitle(t('auth.login.title'));
  const state = (location.state ?? {}) as LoginRedirectState;

  if (session.data?.status === 'authenticated') {
    return <Navigate to={state.from ?? '/calendario'} replace />;
  }
  return (
    <>
      <h1>{t('auth.login.title')}</h1>
      {state.expired && <p role="alert">{t('auth.sessionExpired')}</p>}
      <p>{t('common.comingSoon')}</p>
    </>
  );
}
