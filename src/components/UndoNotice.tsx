import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { SuccessIcon } from './icons';
import './components.css';

export const UNDO_DURATION_MS = 10_000;

interface Props {
  /** Qué se acaba de hacer ("Curso 1º DAW creado"). */
  message: string;
  onUndo: () => void;
  /** Se llama cuando pasa el tiempo sin deshacer. */
  onExpire: () => void;
  durationMs?: number;
}

/**
 * Confirmación con botón "Deshacer" visible 10 segundos (plan, panel de administración).
 * El tiempo se detiene mientras el ratón o el foco están encima, para dar tiempo a quien
 * lee despacio o navega con teclado (WCAG 2.2.1).
 */
export function UndoNotice({ message, onUndo, onExpire, durationMs = UNDO_DURATION_MS }: Props) {
  const { t } = useTranslation();
  const [paused, setPaused] = useState(false);
  const remaining = useRef(durationMs);
  const expire = useRef(onExpire);

  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (paused) return undefined;
    const startedAt = Date.now();
    const timer = setTimeout(() => {
      expire.current();
    }, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused]);

  // Detener el tiempo no es una interacción (no hace nada por sí mismo), así que se escucha
  // con addEventListener en vez de dar al contenedor manejadores de un elemento interactivo.
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = container.current;
    if (!element) return undefined;
    const pause = () => {
      setPaused(true);
    };
    const resume = () => {
      setPaused(false);
    };
    const events = [
      ['mouseenter', pause],
      ['mouseleave', resume],
      ['focusin', pause],
      ['focusout', resume],
    ] as const;
    for (const [name, handler] of events) element.addEventListener(name, handler);
    return () => {
      for (const [name, handler] of events) element.removeEventListener(name, handler);
    };
  }, []);

  return (
    <div className="undo-notice" ref={container}>
      <div role="status" className="undo-notice__status">
        <SuccessIcon />
        <p className="undo-notice__message">{message}</p>
      </div>
      <Button variant="secondary" onClick={onUndo}>
        {t('common.undo')}
      </Button>
    </div>
  );
}
