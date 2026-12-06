import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useLogout, useSession, type Role } from '../features/auth/session';
import { LanguageSelector } from '../i18n/LanguageSelector';
import { SessionWatcher } from './SessionWatcher';
import './layout.css';

interface NavItem {
  to: string;
  labelKey: 'nav.calendar' | 'nav.workload' | 'nav.myCourse' | 'nav.admin' | 'nav.settings';
  roles?: readonly Role[];
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/calendario', labelKey: 'nav.calendar' },
  { to: '/carga', labelKey: 'nav.workload', roles: ['teacher', 'admin'] },
  { to: '/mi-curso', labelKey: 'nav.myCourse', roles: ['teacher'] },
  { to: '/admin', labelKey: 'nav.admin', roles: ['admin'] },
  { to: '/preferencias', labelKey: 'nav.settings' },
];

export function Layout() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const logout = useLogout();
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // Al cambiar de página, el foco va al contenido principal, como al cargar una web nueva.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    mainRef.current?.focus();
  }, [location.pathname]);

  const user = session.data?.status === 'authenticated' ? session.data.user : null;
  const items = NAV_ITEMS.filter((item) => !item.roles || (user && item.roles.includes(user.role)));

  return (
    <>
      <SessionWatcher />
      <a className="skip-link" href="#contenido">
        {t('layout.skipToContent')}
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <p className="site-header__title">{t('app.title')}</p>
          <div className="site-header__tools">
            <LanguageSelector />
            {user && (
              <>
                <span>{t('layout.signedInAs', { name: user.name })}</span>
                <button
                  type="button"
                  className="link-button"
                  disabled={logout.isPending}
                  onClick={() => {
                    logout.mutate(undefined, {
                      onSettled: () => {
                        void navigate('/entrar', { replace: true });
                      },
                    });
                  }}
                >
                  {t('layout.logout')}
                </button>
              </>
            )}
          </div>
        </div>
        {user && (
          <nav aria-label={t('nav.label')} className="site-nav">
            <ul>
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to}>{t(item.labelKey)}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>
      <main id="contenido" ref={mainRef} tabIndex={-1} className="site-main">
        <Outlet />
      </main>
    </>
  );
}
