import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api, unwrap } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { PasswordField } from '../../components/PasswordField';
import { TextField } from '../../components/TextField';
import { isLanguage, LANGUAGES, type Language } from '../../i18n';
import { STAFF_EMAIL, STUDENT_EMAIL } from '../auth/validation';
import '../auth/auth.css';

interface Errors {
  secret?: string;
  name?: string;
  email?: string;
}

/**
 * Primera configuración: crea la primera cuenta de administración cuando la aplicación aún
 * no tiene ninguna. Pide la clave `SETUP_SECRET` del servidor y, al terminar, lleva a elegir
 * la contraseña con el enlace de activación (no se envía por correo).
 */
export function SetupPage() {
  const { t, i18n } = useTranslation();
  usePageTitle(t('setup.title'));
  const localeId = useId();
  const status = useQuery({
    queryKey: ['setup'],
    queryFn: () => unwrap(api.GET('/setup')),
  });

  const [secret, setSecret] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [locale, setLocale] = useState<Language>(isLanguage(i18n.language) ? i18n.language : 'es');
  const [errors, setErrors] = useState<Errors>({});

  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/setup/admin', {
          body: { secret, name: name.trim(), email: email.trim().toLowerCase(), locale },
        }),
      ),
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (!secret) next.secret = t('setup.errors.secret');
    if (!name.trim()) next.name = t('setup.errors.name');
    const normalized = email.trim().toLowerCase();
    // La primera cuenta puede ser de alumnado: quien mantiene la app la cede después.
    if (!STAFF_EMAIL.test(normalized) && !STUDENT_EMAIL.test(normalized)) {
      next.email = t('setup.errors.email');
    }
    setErrors(next);
    if (next.secret || next.name || next.email) return;
    create.mutate();
  };

  if (create.data) return <SetupDone link={create.data.link} expiresAt={create.data.expiresAt} />;

  return (
    <div className="auth-page">
      <h1>{t('setup.title')}</h1>
      {status.isPending && <p role="status">{t('common.loading')}</p>}
      {status.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, status.error)}
        </Notice>
      )}
      {status.data?.available === false && (
        <>
          <Notice tone="info">{t('setup.unavailable')}</Notice>
          <p>
            <Link to="/entrar">{t('auth.activate.goToLogin')}</Link>
          </p>
        </>
      )}
      {status.data?.available && (
        <>
          <p>{t('setup.intro')}</p>
          {create.isError && (
            <Notice tone="error" live="assertive">
              {errorMessage(t, create.error)}
            </Notice>
          )}
          <form noValidate onSubmit={onSubmit}>
            <PasswordField
              label={t('setup.fields.secret')}
              hint={t('setup.hints.secret')}
              name="setup-secret"
              autoComplete="off"
              required
              maxLength={200}
              value={secret}
              error={errors.secret}
              onChange={(event) => {
                setSecret(event.target.value);
              }}
            />
            <TextField
              label={t('setup.fields.name')}
              hint={t('setup.hints.name')}
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              error={errors.name}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
            <TextField
              label={t('setup.fields.email')}
              hint={t('setup.hints.email')}
              type="email"
              inputMode="email"
              required
              maxLength={254}
              autoComplete="email"
              spellCheck={false}
              value={email}
              error={errors.email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
            <div className="field">
              <label htmlFor={localeId} className="field__label">
                {t('setup.fields.locale')}
              </label>
              <select
                id={localeId}
                className="field__input"
                value={locale}
                onChange={(event) => {
                  const { value } = event.target;
                  if (isLanguage(value)) setLocale(value);
                }}
              >
                {LANGUAGES.map((language) => (
                  <option key={language} value={language} lang={language}>
                    {t(`language.${language}`)}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" busy={create.isPending}>
              {t('setup.submit')}
            </Button>
          </form>
        </>
      )}
    </div>
  );
}

/** Cuenta creada: el siguiente paso es elegir la contraseña con el enlace recibido. */
function SetupDone({ link, expiresAt }: { link: string; expiresAt: string }) {
  const { t, i18n } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(
    new Date(expiresAt),
  );
  return (
    <div className="auth-page">
      <h1 ref={heading} tabIndex={-1}>
        {t('setup.done.title')}
      </h1>
      <p>{t('setup.done.text', { date })}</p>
      <p>
        <a className="btn btn--primary" href={link}>
          {t('setup.done.continue')}
        </a>
      </p>
      <p>{t('setup.done.lost')}</p>
    </div>
  );
}
