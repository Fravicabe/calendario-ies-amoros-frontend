import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation } from 'react-router';
import './admin.css';

/**
 * Marco del panel de administración: texto de 18 px, botones de 48 px y, fuera de la
 * portada, un enlace para volver a ella (plan, panel para personas no técnicas).
 */
export function AdminLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const atHome = pathname.replace(/\/$/, '') === '/admin';
  return (
    <div className="admin">
      {!atHome && (
        <p className="admin__back">
          <Link to="/admin">{t('admin.backToPanel')}</Link>
        </p>
      )}
      <Outlet />
    </div>
  );
}
