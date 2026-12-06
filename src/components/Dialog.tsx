import { useEffect, useId, useRef, type ReactNode } from 'react';
import './components.css';

export interface DialogProps {
  open: boolean;
  /** Se llama al cerrar con Escape o desde un botón del diálogo. */
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Botones de acción, en el orden en que se recorren con el teclado. */
  actions: ReactNode;
}

/**
 * Diálogo modal con el elemento nativo <dialog>: el navegador ya atrapa el foco dentro,
 * cierra con Escape, deja el resto de la página inerte y devuelve el foco al cerrar.
 */
export function Dialog({ open, onClose, title, children, actions }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId} className="dialog__title">
        {title}
      </h2>
      <div className="dialog__body">{children}</div>
      <div className="dialog__actions">{actions}</div>
    </dialog>
  );
}
