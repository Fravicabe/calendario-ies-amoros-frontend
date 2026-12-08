import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useSession } from '../auth/session';

/** Pestañas de Legado: el catálogo para todo el mundo; proponer y lo mío para el alumnado. */
export function LegacyNav() {
  const { t } = useTranslation();
  const session = useSession();
  const user = session.data?.status === 'authenticated' ? session.data.user : null;
  const isStudent = user?.role === 'student';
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
      </ul>
    </nav>
  );
}
