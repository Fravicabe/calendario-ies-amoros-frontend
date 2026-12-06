import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';
import { canManage, useSession, type Role } from '../features/auth/session';
import { ErrorPage } from './pages/ErrorPage';
import { ForbiddenPage } from './pages/ForbiddenPage';

export interface LoginRedirectState {
  from?: string;
  expired?: boolean;
}

interface Props {
  /** Roles que pueden entrar. Sin roles, basta con tener sesión. */
  roles?: readonly Role[];
  /** Solo quien usa el panel: administración o jefatura de estudios. */
  manager?: boolean;
  children: ReactNode;
}

/**
 * Protege una ruta en la interfaz. Es solo comodidad: quien decide de verdad es el backend,
 * que comprueba la sesión y el rol en cada petición.
 */
export function RequireAuth({ roles, manager = false, children }: Props) {
  const { t } = useTranslation();
  const location = useLocation();
  const session = useSession();

  if (session.isPending) {
    return <p role="status">{t('common.loading')}</p>;
  }
  if (session.isError) {
    return (
      <ErrorPage
        onRetry={() => {
          void session.refetch();
        }}
      />
    );
  }
  if (session.data.status === 'anonymous') {
    const state: LoginRedirectState = {
      from: location.pathname + location.search,
      expired: session.data.expired,
    };
    return <Navigate to="/entrar" replace state={state} />;
  }
  if (
    (roles && !roles.includes(session.data.user.role)) ||
    (manager && !canManage(session.data.user))
  ) {
    return <ForbiddenPage />;
  }
  return children;
}
