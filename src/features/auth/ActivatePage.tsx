import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, unwrap } from '../../api/client';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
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
 * Activación de la cuenta desde el enlace de la invitación (`/activar#<token>`). El token va
 * tras "#", así que nunca llega a los registros de ningún servidor; además se quita de la
 * barra de direcciones y del historial en cuanto se lee.
 */
export function ActivatePage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  usePageTitle(t('auth.activate.title'));

  const [token] = useState(() => location.hash.slice(1));
  const [values, setValues] = useState<NewPasswordValues>({ password: '', repeat: '' });
  const [errors, setErrors] = useState<NewPasswordErrors>({});

  useEffect(() => {
    if (location.hash) void navigate({ pathname: location.pathname, hash: '' }, { replace: true });
  }, [location.hash, location.pathname, navigate]);

  const activate = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/auth/activate', { body: { token, password: values.password } })),
    onSuccess: async ({ user }) => {
      await startSession(queryClient, user);
      await navigate('/calendario', { replace: true });
    },
  });

  if (!INVITATION_TOKEN.test(token)) {
    return (
      <div className="auth-page">
        <h1>{t('auth.activate.title')}</h1>
        <Notice tone="error">{t('apiErrors.INVALID_INVITATION')}</Notice>
        <Link to="/entrar">{t('auth.activate.goToLogin')}</Link>
      </div>
    );
  }

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = validateNewPassword(t, values);
    setErrors(next);
    if (next.password || next.repeat) return;
    activate.mutate();
  };

  return (
    <div className="auth-page">
      <h1>{t('auth.activate.title')}</h1>
      <p>{t('auth.activate.intro')}</p>
      {activate.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, activate.error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <NewPasswordFields values={values} errors={errors} onChange={setValues} />
        <Button type="submit" busy={activate.isPending}>
          {t('auth.activate.submit')}
        </Button>
      </form>
    </div>
  );
}
