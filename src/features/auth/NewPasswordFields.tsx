import { useTranslation } from 'react-i18next';
import { PasswordField } from '../../components/PasswordField';
import { PASSWORD_MIN_LENGTH, type NewPasswordErrors, type NewPasswordValues } from './validation';

interface Props {
  values: NewPasswordValues;
  errors: NewPasswordErrors;
  onChange: (values: NewPasswordValues) => void;
}

/** Contraseña nueva y su repetición, con la política explicada antes de escribir. */
export function NewPasswordFields({ values, errors, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <PasswordField
        label={t('auth.fields.newPassword')}
        hint={t('auth.newPasswordHint', { min: PASSWORD_MIN_LENGTH })}
        name="new-password"
        autoComplete="new-password"
        required
        value={values.password}
        error={errors.password}
        onChange={(event) => {
          onChange({ ...values, password: event.target.value });
        }}
      />
      <PasswordField
        label={t('auth.fields.repeatPassword')}
        name="repeat-password"
        autoComplete="new-password"
        required
        value={values.repeat}
        error={errors.repeat}
        onChange={(event) => {
          onChange({ ...values, repeat: event.target.value });
        }}
      />
    </>
  );
}
