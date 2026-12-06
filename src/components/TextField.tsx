import { useId, type InputHTMLAttributes } from 'react';
import { ErrorIcon } from './icons';
import './components.css';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  /** Ayuda visible bajo la etiqueta (por ejemplo, el formato esperado). */
  hint?: string;
  /** Mensaje de error; también marca el campo como no válido para lectores de pantalla. */
  error?: string | undefined;
}

/**
 * Campo de texto con etiqueta siempre visible (nunca solo un placeholder). La ayuda y el
 * error se enlazan con aria-describedby para que el lector de pantalla los lea al entrar.
 */
export function TextField({ label, hint, error, required, className, ...rest }: TextFieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={['field', error ? 'field--invalid' : '', className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className="field__label">
        {label}
        {required && (
          <span aria-hidden="true" className="field__required">
            {' *'}
          </span>
        )}
      </label>
      {hint && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      <input
        id={id}
        className="field__input"
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...rest}
      />
      {error && (
        <p id={errorId} className="field__error">
          <ErrorIcon size={18} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
