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
import { STAFF_EMAIL } from '../../auth/validation';
import { adminKeys } from '../api';
import type { AdminsPageState } from './AdminsPage';

interface Errors {
  name?: string;
  email?: string;
}

/** Invitar a otra persona (profesorado, @edu.gva.es) como administración. */
export function NewAdminPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.newAdmin.title'));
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
        api.POST('/admins', {
          body: { name: name.trim(), email: email.trim().toLowerCase(), locale },
        }),
      ),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.admins });
      const state: AdminsPageState = {
        created: { name: result.admin.name, invitation: result.invitation },
      };
      await navigate('/admin/administracion', { state });
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = t('admin.newAdmin.errors.name');
    if (!STAFF_EMAIL.test(email.trim().toLowerCase()))
      next.email = t('admin.newAdmin.errors.email');
    setErrors(next);
    if (next.name || next.email) return;
    create.mutate();
  };

  return (
    <>
      <h1>{t('admin.newAdmin.title')}</h1>
      <p>{t('admin.newAdmin.intro')}</p>
      {create.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, create.error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <TextField
          label={t('admin.newAdmin.fields.name')}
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
          label={t('admin.newAdmin.fields.email')}
          hint={t('admin.newAdmin.hints.email')}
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
            {t('admin.newAdmin.fields.locale')}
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
        <div className="admin-actions">
          <Button type="submit" size="large" busy={create.isPending}>
            {t('admin.newAdmin.submit')}
          </Button>
        </div>
      </form>
      <p>
        <Link to="/admin/administracion">{t('admin.newAdmin.cancel')}</Link>
      </p>
    </>
  );
}
