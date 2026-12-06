import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePageTitle } from '../../app/usePageTitle';

const SECTIONS = [
  { to: '/admin/cursos', key: 'courses' },
  { to: '/admin/profesorado', key: 'teachers' },
  { to: '/admin/asignaturas', key: 'subjects' },
  { to: '/admin/calendario-escolar', key: 'schoolCalendar' },
  { to: '/admin/limites', key: 'limits' },
  { to: '/admin/administracion', key: 'admins' },
] as const;

/** Portada del panel: una tarea por pantalla, cada una explicada en una frase. */
export function AdminHomePage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.home.title'));
  return (
    <>
      <h1>{t('admin.home.title')}</h1>
      <p>{t('admin.home.intro')}</p>
      <ul className="admin-sections">
        {SECTIONS.map((section) => (
          <li key={section.key}>
            <Link to={section.to} className="admin-sections__link">
              <span className="admin-sections__title">{t(`admin.home.${section.key}.title`)}</span>
              <span className="admin-sections__text">{t(`admin.home.${section.key}.text`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
