import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from './icons';
import './components.css';

export type NoticeTone = 'info' | 'success' | 'warning' | 'error';

const ICONS = { info: InfoIcon, success: SuccessIcon, warning: WarningIcon, error: ErrorIcon };

interface Props {
  tone: NoticeTone;
  title?: string;
  children: ReactNode;
  /**
   * "polite" anuncia el aviso cuando aparece sin interrumpir; "assertive" interrumpe (errores
   * que bloquean). Sin valor, el aviso es estático y no se anuncia.
   */
  live?: 'polite' | 'assertive';
}

/**
 * Aviso con icono, texto del tipo ("Error:", "Aviso:"…) y mensaje: el significado nunca
 * depende solo del color (principio V de la constitución).
 */
export function Notice({ tone, title, children, live }: Props) {
  const { t } = useTranslation();
  const Icon = ICONS[tone];
  const role = live === 'assertive' ? 'alert' : live === 'polite' ? 'status' : undefined;
  return (
    <div className={`notice notice--${tone}`} role={role}>
      <Icon />
      <div>
        <p className="notice__title">
          <span className="visually-hidden">{t(`notice.${tone}`)}</span>
          {title}
        </p>
        <div className="notice__body">{children}</div>
      </div>
    </div>
  );
}
