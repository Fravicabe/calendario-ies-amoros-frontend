import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useSession } from '../auth/session';
import { seesLegacyManagement } from './access';

/**
 * Pestañas de Legado: el catálogo para todo el mundo; proponer y lo mío para el alumnado;
 * registrar objetos y la gestión para quien gestiona.
 */
export function LegacyNav() {
  const { t } = useTranslation();
  const session = useSession();
  const auth = session.data?.status === 'authenticated' ? session.data : null;
  const isStudent = auth?.user.role === 'student';
  const manages = auth ? seesLegacyManagement(auth.user, auth.courses) : false;
  return (
    <nav aria-label={t('legacy.nav.label')} className="legacy-nav">
      <ul>
        <li>
          <NavLink to="/legado" end>
            {t('legacy.nav.catalog')}
          </NavLink>
        </li>
        {isStudent && (
          <>
            <li>
              <NavLink to="/legado/mis-cosas">{t('legacy.nav.mine')}</NavLink>
            </li>
            <li>
              <NavLink to="/legado/nuevo">{t('legacy.nav.propose')}</NavLink>
            </li>
          </>
        )}
        {manages && !isStudent && (
          <li>
            <NavLink to="/legado/nuevo">{t('legacy.nav.register')}</NavLink>
          </li>
        )}
        {manages && (
          <li>
            <NavLink to="/legado/gestion">{t('legacy.nav.management')}</NavLink>
          </li>
        )}
      </ul>
    </nav>
  );
}
