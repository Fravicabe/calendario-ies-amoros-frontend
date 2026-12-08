import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { ApiError, api, unwrap } from '../../api/client';
import type { LoginRedirectState } from '../../app/RequireAuth';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { PasswordField } from '../../components/PasswordField';
import { TextField } from '../../components/TextField';
import { errorMessage } from '../../api/error-message';
import { startSession, useSession } from './session';
import { looksLikeEmail } from './validation';
import './auth.css';

interface FieldErrors {
  email?: string;
  password?: string;
}

export function LoginPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useSession();
  usePageTitle(t('auth.login.title'));
  const state = (location.state ?? {}) as LoginRedirectState;
  const target = state.from ?? '/calendario';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Cuentas con verificación en dos pasos: tras la contraseña se pide el código.
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const login = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/auth/login', {
          body: { email: email.trim(), password, ...(needsCode ? { code: code.trim() } : {}) },
        }),
      ),
    onSuccess: async ({ user }) => {
      await startSession(queryClient, user);
      await navigate(target, { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'TWO_FACTOR_REQUIRED') setNeedsCode(true);
    },
  });
  const askingForCode =
    login.error instanceof ApiError && login.error.code === 'TWO_FACTOR_REQUIRED';

  if (session.data?.status === 'authenticated' && !login.isPending) {
    return <Navigate to={target} replace />;
  }

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors: FieldErrors = {};
    if (!looksLikeEmail(email.trim())) errors.email = t('auth.errors.email');
    if (password.length === 0) errors.password = t('auth.errors.passwordRequired');
    setFieldErrors(errors);
    if (errors.email || errors.password) return;
    login.mutate();
  };

  return (
    <div className="auth-page">
      <h1>{t('auth.login.title')}</h1>
      {state.expired && !login.isError && (
        <Notice tone="warning" live="polite">
          {t('auth.sessionExpired')}
        </Notice>
      )}
      {askingForCode && (
        <Notice tone="info" live="polite">
          {t('auth.login.codeNeeded')}
        </Notice>
      )}
      {login.isError && !askingForCode && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, login.error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <TextField
          label={t('auth.fields.email')}
          hint={t('auth.login.emailHint')}
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          required
          value={email}
          error={fieldErrors.email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <PasswordField
          label={t('auth.fields.password')}
          name="password"
          autoComplete="current-password"
          required
          value={password}
          error={fieldErrors.password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        {needsCode && (
          <TextField
            label={t('auth.login.code')}
            hint={t('auth.login.codeHint')}
            name="code"
            autoComplete="one-time-code"
            required
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
        )}
        <Button type="submit" busy={login.isPending}>
          {t('auth.login.submit')}
        </Button>
      </form>
      <p>{t('auth.login.noAccount')}</p>
    </div>
  );
}
