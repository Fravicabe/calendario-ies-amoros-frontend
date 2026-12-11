import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { CalendarIcon, ShieldIcon } from '../components/icons';
import { canManage, useSession, type Role } from '../features/auth/session';
import { LanguageSelector } from '../i18n/LanguageSelector';
import { SessionWatcher } from './SessionWatcher';
import { UserMenu } from './UserMenu';
import './layout.css';

interface NavItem {
  to: string;
  labelKey: 'nav.calendar' | 'nav.workload' | 'nav.myCourse' | 'nav.legacy';
  roles?: readonly Role[];
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/calendario', labelKey: 'nav.calendar' },
  // El alumnado, justo después del calendario: es lo que más busca el profesorado.
  { to: '/mi-curso', labelKey: 'nav.myCourse', roles: ['teacher'] },
  { to: '/carga', labelKey: 'nav.workload', roles: ['teacher'] },
  { to: '/legado', labelKey: 'nav.legacy' },
];

export function Layout() {
  const { t } = useTranslation();
  const location = useLocation();
  const session = useSession();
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
  const signedIn = user !== null;

  // En móvil las pestañas se deslizan de lado: la de la página actual siempre a la vista.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const current = navRef.current?.querySelector('a[aria-current="page"]');
    if (current && typeof current.scrollIntoView === 'function') {
      current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [location.pathname, signedIn]);

  return (
    <>
      <SessionWatcher />
      <a className="skip-link" href="#contenido">
        {t('layout.skipToContent')}
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <p className="site-header__title">
            <Link to={user ? '/calendario' : '/entrar'} className="brand">
              <span className="brand__mark">
                <CalendarIcon size={24} />
              </span>
              <span className="brand__text">
                <span className="brand__name">{t('app.name')}</span>
                <span className="brand__school">{t('app.school')}</span>
              </span>
            </Link>
          </p>
          <div className="site-header__tools">
            <LanguageSelector />
            {user && <UserMenu name={user.name} />}
          </div>
        </div>
        {user && (
          <nav aria-label={t('nav.label')} className="site-nav" ref={navRef}>
            <ul>
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to}>{t(item.labelKey)}</NavLink>
                </li>
              ))}
              {canManage(user) && (
                // La administración es una zona aparte: a la derecha y con otro aspecto.
                <li className="site-nav__admin">
                  <NavLink to="/admin">
                    <ShieldIcon size={18} />
                    {t('nav.admin')}
                  </NavLink>
                </li>
              )}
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
