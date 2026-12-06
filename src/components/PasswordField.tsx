import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextField, type TextFieldProps } from './TextField';

type Props = Omit<TextFieldProps, 'type'>;

/**
 * Campo de contraseña con un botón para mostrarla. Ayuda a quien escribe con dificultad o
 * desde el móvil a comprobar lo que ha puesto antes de enviar.
 */
export function PasswordField(props: Props) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <TextField {...props} type={visible ? 'text' : 'password'} spellCheck={false} />
      <button
        type="button"
        className="link-button password-field__toggle"
        aria-pressed={visible}
        onClick={() => {
          setVisible((v) => !v);
        }}
      >
        {t('auth.showPassword', { field: props.label.toLocaleLowerCase() })}
      </button>
    </div>
  );
}
