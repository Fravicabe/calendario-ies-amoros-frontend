import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/** Título de la pestaña: lo primero que anuncia un lector de pantalla al cambiar de página. */
export function usePageTitle(title: string): void {
  const { t } = useTranslation();
  const appName = t('app.title');
  useEffect(() => {
    document.title = `${title} · ${appName}`;
  }, [title, appName]);
}
