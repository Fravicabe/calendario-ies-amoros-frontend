import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { PasswordField } from '../../components/PasswordField';
import { errorMessage } from '../../api/error-message';
import { NewPasswordFields } from './NewPasswordFields';
import { validateNewPassword, type NewPasswordErrors, type NewPasswordValues } from './validation';
import './auth.css';

interface Errors extends NewPasswordErrors {
  current?: string;
}

/** Cambio de contraseña. El backend cierra las demás sesiones de la persona. */
export function ChangePasswordPage() {
  const { t } = useTranslation();
  usePageTitle(t('auth.changePassword.title'));
  const [current, setCurrent] = useState('');
  const [values, setValues] = useState<NewPasswordValues>({ password: '', repeat: '' });
  const [errors, setErrors] = useState<Errors>({});

  const change = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/auth/password', {
          body: { currentPassword: current, newPassword: values.password },
        }),
      ),
    onSuccess: () => {
      setCurrent('');
      setValues({ password: '', repeat: '' });
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = validateNewPassword(t, values);
    if (current.length === 0) next.current = t('auth.errors.passwordRequired');
    setErrors(next);
    if (next.current || next.password || next.repeat) return;
    change.mutate();
  };

  return (
    <div className="auth-page">
      <h1>{t('auth.changePassword.title')}</h1>
      {change.isSuccess && (
        <Notice tone="success" live="polite">
          {t('auth.changePassword.done')}
        </Notice>
      )}
      {change.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, change.error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <PasswordField
          label={t('auth.fields.currentPassword')}
          name="current-password"
          autoComplete="current-password"
          required
          value={current}
          error={errors.current}
          onChange={(event) => {
            setCurrent(event.target.value);
          }}
        />
        <NewPasswordFields values={values} errors={errors} onChange={setValues} />
        <Button type="submit" busy={change.isPending}>
          {t('auth.changePassword.submit')}
        </Button>
      </form>
    </div>
  );
}
