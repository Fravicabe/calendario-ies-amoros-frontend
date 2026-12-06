import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useLocation } from 'react-router';
import { HomeIcon } from '../../components/icons';
import { ADMIN_SECTIONS } from './sections';
import './admin.css';

/**
 * Marco del panel de administración: texto de 18 px, botones de 48 px y, fuera de la
 * portada, un menú lateral con todas las secciones (en móvil, encima del contenido).
 */
export function AdminLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const atHome = pathname.replace(/\/$/, '') === '/admin';
  if (atHome) {
    return (
      <div className="admin">
        <Outlet />
      </div>
    );
  }
  return (
    <div className="admin admin--with-menu">
      <nav aria-label={t('admin.menu.label')} className="admin-menu">
        <ul>
          <li>
            <NavLink to="/admin" end>
              <HomeIcon size={20} />
              {t('admin.menu.home')}
            </NavLink>
          </li>
          {ADMIN_SECTIONS.map((section) => (
            <li key={section.key}>
              <NavLink to={section.to}>
                <section.Icon size={20} />
                {t(`admin.menu.${section.key}`)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="admin__content">
        <Outlet />
      </div>
    </div>
  );
}
