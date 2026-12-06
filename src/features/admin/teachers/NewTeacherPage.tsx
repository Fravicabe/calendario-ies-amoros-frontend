import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import { Notice } from '../../../components/Notice';
import { TextField } from '../../../components/TextField';
import { isLanguage, LANGUAGES, type Language } from '../../../i18n';
import { adminKeys } from '../api';
import type { TeachersPageState } from './TeachersPage';

/** Correo del profesorado: el backend solo acepta cuentas @edu.gva.es. */
const STAFF_EMAIL = /^[a-z0-9._%+-]+@edu\.gva\.es$/;

interface Errors {
  name?: string;
  email?: string;
}

/** Alta de un profesor: se le envía una invitación para que elija su contraseña. */
export function NewTeacherPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.newTeacher.title'));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const localeId = useId();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [locale, setLocale] = useState<Language>('es');
  const [errors, setErrors] = useState<Errors>({});

  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/teachers', {
          body: { name: name.trim(), email: email.trim().toLowerCase(), locale },
        }),
      ),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.teachers });
      const state: TeachersPageState = {
        created: { name: result.teacher.name, invitation: result.invitation },
      };
      await navigate('/admin/profesorado', { state });
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = t('admin.newTeacher.errors.name');
    if (!STAFF_EMAIL.test(email.trim().toLowerCase()))
      next.email = t('admin.newTeacher.errors.email');
    setErrors(next);
    if (next.name || next.email) return;
    create.mutate();
  };

  return (
    <>
      <h1>{t('admin.newTeacher.title')}</h1>
      <p>{t('admin.newTeacher.intro')}</p>
      {create.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, create.error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <TextField
          label={t('admin.newTeacher.fields.name')}
          required
          maxLength={100}
          autoComplete="off"
          value={name}
          error={errors.name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <TextField
          label={t('admin.newTeacher.fields.email')}
          hint={t('admin.newTeacher.hints.email')}
          type="email"
          required
          maxLength={254}
          autoComplete="off"
          spellCheck={false}
          value={email}
          error={errors.email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <div className="field">
          <label htmlFor={localeId} className="field__label">
            {t('admin.newTeacher.fields.locale')}
          </label>
          <p className="field__hint" id={`${localeId}-hint`}>
            {t('admin.newTeacher.hints.locale')}
          </p>
          <select
            id={localeId}
            className="field__input"
            aria-describedby={`${localeId}-hint`}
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
        <div className="admin-actions">
          <Button type="submit" size="large" busy={create.isPending}>
            {t('admin.newTeacher.submit')}
          </Button>
        </div>
      </form>
      <p>
        <Link to="/admin/profesorado">{t('admin.newTeacher.cancel')}</Link>
      </p>
    </>
  );
}
