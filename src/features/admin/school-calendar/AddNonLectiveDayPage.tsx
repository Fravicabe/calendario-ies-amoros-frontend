import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import { Notice } from '../../../components/Notice';
import { TextField } from '../../../components/TextField';
import { academicYearBounds } from '../academic-year';
import { useAdminYear } from '../useAdminYear';
import { schoolCalendarKey, SCOPES } from './api';
import type { SchoolCalendarPageState } from './SchoolCalendarPage';

type Scope = (typeof SCOPES)[number];

interface Errors {
  name?: string;
  from?: string;
  to?: string;
}

/**
 * Añadir un día no lectivo suelto (por ejemplo, un día de libre disposición). Si dura
 * varios días, se indica el último; los nombres en valenciano e inglés son opcionales.
 */
export function AddNonLectiveDayPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.newDay.title'));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { year } = useAdminYear();
  const { first, last } = academicYearBounds(year);
  const back = `/admin/calendario-escolar?anio=${year}`;

  const [nameEs, setNameEs] = useState('');
  const [nameCa, setNameCa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [scope, setScope] = useState<Scope>('school');
  const [errors, setErrors] = useState<Errors>({});

  const add = useMutation({
    mutationFn: () => {
      const ca = nameCa.trim();
      const en = nameEn.trim();
      return unwrap(
        api.POST('/school-calendar/{academicYear}/days', {
          params: { path: { academicYear: year } },
          body: {
            from,
            ...(to ? { to } : {}),
            name: { es: nameEs.trim(), ...(ca ? { ca } : {}), ...(en ? { en } : {}) },
            scope,
          },
        }),
      );
    },
    onSuccess: async (calendar) => {
      queryClient.setQueryData(schoolCalendarKey(year), calendar);
      const state: SchoolCalendarPageState = {
        changed: t('admin.schoolCalendar.added', { name: nameEs.trim() }),
      };
      await navigate(back, { state });
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (!nameEs.trim()) next.name = t('admin.newDay.errors.name');
    if (!from) next.from = t('admin.newDay.errors.from');
    else if (from < first || from > last) next.from = t('admin.newDay.errors.outside', { year });
    if (to && (to < first || to > last)) next.to = t('admin.newDay.errors.outside', { year });
    else if (to && from && to < from) next.to = t('admin.newDay.errors.order');
    setErrors(next);
    if (next.name || next.from || next.to) return;
    add.mutate();
  };

  return (
    <>
      <h1>{t('admin.newDay.title')}</h1>
      <p>{t('admin.newDay.intro', { year })}</p>
      {add.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, add.error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <TextField
          label={t('admin.newDay.fields.nameEs')}
          hint={t('admin.newDay.hints.nameEs')}
          required
          maxLength={100}
          autoComplete="off"
          lang="es"
          value={nameEs}
          error={errors.name}
          onChange={(event) => {
            setNameEs(event.target.value);
          }}
        />
        <TextField
          label={t('admin.newDay.fields.nameCa')}
          hint={t('admin.newDay.hints.optional')}
          maxLength={100}
          autoComplete="off"
          lang="ca-valencia"
          value={nameCa}
          onChange={(event) => {
            setNameCa(event.target.value);
          }}
        />
        <TextField
          label={t('admin.newDay.fields.nameEn')}
          hint={t('admin.newDay.hints.optional')}
          maxLength={100}
          autoComplete="off"
          lang="en"
          value={nameEn}
          onChange={(event) => {
            setNameEn(event.target.value);
          }}
        />
        <TextField
          label={t('admin.newDay.fields.from')}
          type="date"
          required
          min={first}
          max={last}
          value={from}
          error={errors.from}
          onChange={(event) => {
            setFrom(event.target.value);
          }}
        />
        <TextField
          label={t('admin.newDay.fields.to')}
          hint={t('admin.newDay.hints.to')}
          type="date"
          min={from || first}
          max={last}
          value={to}
          error={errors.to}
          onChange={(event) => {
            setTo(event.target.value);
          }}
        />
        <fieldset className="choice-group">
          <legend>{t('admin.newDay.fields.scope')}</legend>
          {SCOPES.map((value) => (
            <label key={value} className="choice">
              <input
                type="radio"
                name="scope"
                value={value}
                checked={scope === value}
                onChange={() => {
                  setScope(value);
                }}
              />
              {t(`admin.schoolCalendar.scopes.${value}`)}
            </label>
          ))}
        </fieldset>
        <div className="admin-actions">
          <Button type="submit" size="large" busy={add.isPending}>
            {t('admin.newDay.submit')}
          </Button>
        </div>
      </form>
      <p>
        <Link to={back}>{t('admin.newDay.cancel')}</Link>
      </p>
    </>
  );
}
