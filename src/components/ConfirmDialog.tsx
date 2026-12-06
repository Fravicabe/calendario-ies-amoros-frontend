import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { Dialog } from './Dialog';

interface Props {
  open: boolean;
  title: string;
  children: ReactNode;
  /** Texto del botón que confirma, con el verbo de la acción ("Borrar examen"). */
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Acción destructiva: el botón de confirmar va en rojo. */
  destructive?: boolean;
  busy?: boolean;
}

/**
 * Confirmación en lenguaje llano antes de un cambio importante. "Cancelar" va primero para
 * que sea lo que recibe el foco: pulsar Intro sin leer no borra nada.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  destructive = false,
  busy = false,
}: Props) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      actions={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm} busy={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
