import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import { ChartIcon } from '../../components/icons';
import { useSession } from '../auth/session';
import { ADMIN_SECTIONS } from './sections';
import './admin.css';

/**
 * Marco del panel de administración, como un panel clásico: menú lateral fijo con el
 * resumen y todas las secciones (en móvil, encima del contenido), texto de 18 px y
 * botones de 48 px.
 */
export function AdminLayout() {
  const { t } = useTranslation();
  const session = useSession();
  const isAdmin = session.data?.status === 'authenticated' && session.data.user.role === 'admin';
  const sections = ADMIN_SECTIONS.filter((section) => isAdmin || !section.adminOnly);
  return (
    <div className="admin admin--with-menu">
      <nav aria-label={t('admin.menu.label')} className="admin-menu">
        <ul>
          <li>
            <NavLink to="/admin" end>
              <ChartIcon size={20} />
              {t('admin.menu.home')}
            </NavLink>
          </li>
          {sections.map((section) => (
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
