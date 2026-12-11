import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, ApiError, unwrap } from '../../api/client';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { errorMessage } from '../../api/error-message';
import { NewPasswordFields } from './NewPasswordFields';
import { startSession } from './session';
import {
  INVITATION_TOKEN,
  validateNewPassword,
  type NewPasswordErrors,
  type NewPasswordValues,
} from './validation';
import './auth.css';

/**
 * Activación de la cuenta desde el enlace de la invitación (`/activar#<token>`): nombre real
 * (el que sale del correo suele ser una abreviatura) y contraseña. El token va
 * tras "#", así que nunca llega a los registros de ningún servidor.
 * Se queda en la dirección hasta activar la cuenta: si se quitara al leerlo, recargar, volver
 * atrás o pulsar «Abrir en el navegador» desde WhatsApp o Instagram dejaría el enlace sin
 * código. Al activar, la entrada del historial se sustituye y el token desaparece de ella.
 */
export function ActivatePage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  usePageTitle(t('auth.activate.title'));

  const token = location.hash.slice(1);
  const [values, setValues] = useState<NewPasswordValues>({ password: '', repeat: '' });
  const [errors, setErrors] = useState<NewPasswordErrors>({});
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();

  const activate = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/auth/activate', {
          body: { token, password: values.password, name: name.trim() },
        }),
      ),
    onSuccess: async ({ user }) => {
      await startSession(queryClient, user);
      await navigate('/calendario', { replace: true });
    },
  });

  if (!INVITATION_TOKEN.test(token)) {
    return (
      <div className="auth-page">
        <h1>{t('auth.activate.title')}</h1>
        <Notice tone="error">{t('auth.activate.incomplete')}</Notice>
        <Link to="/entrar">{t('auth.activate.goToLogin')}</Link>
      </div>
    );
  }

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = validateNewPassword(t, values);
    const nextNameError = name.trim() ? undefined : t('auth.activate.nameEmpty');
    setErrors(next);
    setNameError(nextNameError);
    if (nextNameError || next.password || next.repeat) return;
    activate.mutate();
  };

  return (
    <div className="auth-page">
      <h1>{t('auth.activate.title')}</h1>
      <p>{t('auth.activate.intro')}</p>
      {activate.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, activate.error)}
          {activate.error instanceof ApiError && activate.error.code === 'INVALID_INVITATION' && (
            <>
              {' '}
              <Link to="/entrar">{t('auth.activate.alreadyActive')}</Link>
            </>
          )}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <TextField
          label={t('auth.activate.nameLabel')}
          hint={t('auth.activate.nameHint')}
          name="name"
          autoComplete="name"
          maxLength={100}
          required
          value={name}
          error={nameError}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <NewPasswordFields values={values} errors={errors} onChange={setValues} />
        <Button type="submit" busy={activate.isPending}>
          {t('auth.activate.submit')}
        </Button>
      </form>
    </div>
  );
}
