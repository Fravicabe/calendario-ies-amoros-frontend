import type { TFunction } from 'i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, ApiError, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { Notice } from '../../../components/Notice';
import { TextField } from '../../../components/TextField';
import { UndoNotice } from '../../../components/UndoNotice';
import {
  adminKeys,
  LIMIT_FIELDS,
  LIMIT_RANGES,
  useSettings,
  type LimitField,
  type Limits,
  type Settings,
} from '../api';

type Values = Record<LimitField, string>;
type Errors = Partial<Record<LimitField, string>>;
type Changes = Partial<Record<LimitField, number>>;

const toValues = (settings: Settings): Values =>
  Object.fromEntries(LIMIT_FIELDS.map((field) => [field, String(settings[field])])) as Values;

/**
 * Límites de carga (P7): cada ajuste explica en una frase qué cambia. Guardar pide
 * confirmación con los cambios en lenguaje llano y después se puede deshacer 10 segundos.
 */
export function LimitsPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.limits.title'));
  const settings = useSettings();

  return (
    <>
      <h1>{t('admin.limits.title')}</h1>
      <p>{t('admin.limits.intro')}</p>
      {settings.isPending && <p role="status">{t('common.loading')}</p>}
      {settings.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, settings.error)}
        </Notice>
      )}
      {settings.isSuccess && <LimitsForm settings={settings.data} />}
    </>
  );
}

/** Cambia cuando cambian los límites guardados: el formulario se vuelve a rellenar. */
const settingsVersion = (settings: Settings) =>
  LIMIT_FIELDS.map((field) => settings[field]).join('-');

function LimitsForm({ settings }: { settings: Settings }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Values>(() => toValues(settings));
  // Si los límites guardados cambian (al guardar, deshacer o por otra persona), el
  // formulario muestra los nuevos. Se ajusta durante el render, sin efecto.
  const [shown, setShown] = useState(() => settingsVersion(settings));
  if (shown !== settingsVersion(settings)) {
    setShown(settingsVersion(settings));
    setValues(toValues(settings));
  }
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState<Changes | null>(null);
  const [undoable, setUndoable] = useState(false);
  const [notice, setNotice] = useState<'saved' | 'undone' | 'unchanged' | null>(null);

  const refresh = (data: Settings) => {
    queryClient.setQueryData(adminKeys.settings, data);
  };

  const save = useMutation({
    mutationFn: (changes: Changes) => unwrap(api.PATCH('/settings', { body: changes })),
    onSuccess: (data) => {
      setPending(null);
      setUndoable(true);
      setNotice(null);
      refresh(data);
    },
    onError: (error) => {
      setPending(null);
      // Otra persona cambió los límites a la vez: se muestran los valores nuevos.
      if (error instanceof ApiError && error.code === 'SETTINGS_CHANGED') {
        void queryClient.invalidateQueries({ queryKey: adminKeys.settings });
      }
    },
  });

  const undo = useMutation({
    mutationFn: () => unwrap(api.POST('/settings/undo')),
    onSuccess: (data) => {
      setUndoable(false);
      setNotice('undone');
      refresh(data);
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { errors: next, limits } = validate(t, values);
    setErrors(next);
    if (!limits) return;
    const changes: Changes = {};
    for (const field of LIMIT_FIELDS) {
      if (limits[field] !== settings[field]) changes[field] = limits[field];
    }
    if (Object.keys(changes).length === 0) {
      setNotice('unchanged');
      return;
    }
    save.reset();
    setNotice(null);
    setPending(changes);
  };

  const error = save.error ?? undo.error;
  const last = settings.lastChange;
  const formatter = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  return (
    <>
      {undoable && (
        <UndoNotice
          message={t('admin.limits.saved')}
          onUndo={() => {
            undo.mutate();
          }}
          onExpire={() => {
            setUndoable(false);
          }}
        />
      )}
      {notice && (
        <Notice tone={notice === 'unchanged' ? 'info' : 'success'} live="polite">
          {t(`admin.limits.${notice}`)}
        </Notice>
      )}
      {error && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, error)}
        </Notice>
      )}

      <form noValidate onSubmit={onSubmit}>
        {LIMIT_FIELDS.map((field) => (
          <TextField
            key={field}
            className="limit-field"
            label={t(`admin.limits.fields.${field}.label`)}
            hint={t(`admin.limits.fields.${field}.hint`, LIMIT_RANGES[field])}
            type="number"
            inputMode="numeric"
            min={LIMIT_RANGES[field].min}
            max={LIMIT_RANGES[field].max}
            step={1}
            required
            value={values[field]}
            error={errors[field]}
            onChange={(event) => {
              setValues((previous) => ({ ...previous, [field]: event.target.value }));
            }}
          />
        ))}
        <Button type="submit" size="large" busy={save.isPending}>
          {t('admin.limits.save')}
        </Button>
      </form>

      {last && (
        <p className="last-change">
          {t('admin.limits.lastChange', {
            date: formatter.format(new Date(last.at)),
            name: last.changedBy?.name ?? t('admin.limits.someone'),
          })}
        </p>
      )}

      <ConfirmDialog
        open={pending !== null}
        title={t('admin.limits.confirmTitle')}
        confirmLabel={t('admin.limits.confirm')}
        busy={save.isPending}
        onCancel={() => {
          setPending(null);
        }}
        onConfirm={() => {
          if (pending) save.mutate(pending);
        }}
      >
        <ul>
          {Object.entries(pending ?? {}).map(([field, to]) => (
            <li key={field}>
              {t('admin.limits.change', {
                field: t(`admin.limits.fields.${field as LimitField}.label`),
                from: settings[field as LimitField],
                to,
              })}
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </>
  );
}

function validate(t: TFunction, values: Values): { errors: Errors; limits: Limits | null } {
  const errors: Errors = {};
  const limits = {} as Limits;
  for (const field of LIMIT_FIELDS) {
    const raw = values[field].trim();
    const value = Number(raw);
    const { min, max } = LIMIT_RANGES[field];
    if (raw === '' || !Number.isInteger(value) || value < min || value > max) {
      errors[field] = t('admin.limits.errors.range', { min, max });
    } else {
      limits[field] = value;
    }
  }
  if (Object.keys(errors).length > 0) return { errors, limits: null };
  if (
    limits.maxExamsPerDay > limits.maxExamsPerWeek ||
    limits.maxExamsPerDay > limits.maxItemsPerDay
  ) {
    errors.maxExamsPerDay = t('admin.limits.errors.consistent');
    return { errors, limits: null };
  }
  return { errors, limits };
}
