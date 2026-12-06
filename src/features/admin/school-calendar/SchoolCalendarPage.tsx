import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import '../../../components/components.css';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { Notice } from '../../../components/Notice';
import { UndoNotice } from '../../../components/UndoNotice';
import { isLanguage } from '../../../i18n';
import { useAdminYear } from '../useAdminYear';
import { YearSelect } from '../YearSelect';
import {
  dayName,
  parseDate,
  schoolCalendarKey,
  useSchoolCalendar,
  type NonLectiveDay,
  type SchoolCalendar,
} from './api';

export interface SchoolCalendarPageState {
  /** Qué se acaba de cambiar desde otra pantalla (añadir un día), para ofrecer "Deshacer". */
  changed?: string;
}

/**
 * Calendario escolar (P8): festivos, vacaciones y días de libre disposición del año, con
 * su nombre en los tres idiomas. Cada cambio se puede deshacer durante 10 segundos.
 */
export function SchoolCalendarPage() {
  const { t, i18n } = useTranslation();
  usePageTitle(t('admin.schoolCalendar.title'));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { year, years, setYear } = useAdminYear();
  const calendar = useSchoolCalendar(year);
  const language = isLanguage(i18n.language) ? i18n.language : 'es';
  const longDate = new Intl.DateTimeFormat(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const formatRange = (from: string, to: string) =>
    from.slice(0, 10) === to.slice(0, 10)
      ? longDate.format(parseDate(from))
      : longDate.formatRange(parseDate(from), parseDate(to));

  const [undoMessage, setUndoMessage] = useState<string | null>(
    (location.state as SchoolCalendarPageState | null)?.changed ?? null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<NonLectiveDay | null>(null);
  const [confirmImport, setConfirmImport] = useState(false);

  const store = (data: SchoolCalendar | null) => {
    queryClient.setQueryData(schoolCalendarKey(year), data);
  };
  const changed = (message: string) => {
    setNotice(null);
    setUndoMessage(message);
    // El aviso de "Deshacer" no debe volver al recargar.
    if (location.state) void navigate(`${location.pathname}${location.search}`, { replace: true });
  };

  const remove = useMutation({
    mutationFn: (day: NonLectiveDay) =>
      unwrap(
        api.DELETE('/school-calendar/{academicYear}/days/{dayId}', {
          params: { path: { academicYear: year, dayId: day.id } },
        }),
      ),
    onSuccess: (data, day) => {
      setToRemove(null);
      store(data);
      changed(t('admin.schoolCalendar.removed', { name: dayName(day, language) }));
    },
    onError: () => {
      setToRemove(null);
    },
  });

  const reimport = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/school-calendar/{academicYear}/import', {
          params: { path: { academicYear: year } },
        }),
      ),
    onSuccess: (data) => {
      setConfirmImport(false);
      store(data);
      changed(t('admin.schoolCalendar.imported'));
    },
    onError: () => {
      setConfirmImport(false);
    },
  });

  const undo = useMutation({
    // 204: se ha deshecho la creación del calendario y ya no queda ninguno.
    mutationFn: async (): Promise<SchoolCalendar | null> =>
      (await unwrap(
        api.POST('/school-calendar/{academicYear}/undo', {
          params: { path: { academicYear: year } },
        }),
      )) ?? null,
    onSuccess: (data) => {
      setUndoMessage(null);
      setNotice(t('admin.schoolCalendar.undone'));
      store(data);
    },
  });

  const error = remove.error ?? reimport.error ?? undo.error;
  const days = [...(calendar.data?.nonLectiveDays ?? [])].sort((a, b) =>
    a.from.localeCompare(b.from),
  );

  return (
    <>
      <h1>{t('admin.schoolCalendar.title')}</h1>
      <p>{t('admin.schoolCalendar.intro')}</p>
      {undoMessage && (
        <UndoNotice
          message={undoMessage}
          onUndo={() => {
            undo.mutate();
          }}
          onExpire={() => {
            setUndoMessage(null);
          }}
        />
      )}
      {notice && (
        <Notice tone="success" live="polite">
          {notice}
        </Notice>
      )}
      {error && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, error)}
        </Notice>
      )}
      <YearSelect value={year} years={years} onChange={setYear} />

      {calendar.isPending && <p role="status">{t('common.loading')}</p>}
      {calendar.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, calendar.error)}
        </Notice>
      )}
      {calendar.isSuccess && calendar.data === null && (
        <Notice tone="info">{t('admin.schoolCalendar.none', { year })}</Notice>
      )}
      {calendar.data && (
        <>
          <p>
            {t('admin.schoolCalendar.classes', {
              start: longDate.format(parseDate(calendar.data.startDate)),
              end: longDate.format(parseDate(calendar.data.endDate)),
            })}
          </p>
          <div className="admin-actions">
            <Link className="btn btn--primary" to={`/admin/calendario-escolar/nuevo?anio=${year}`}>
              {t('admin.schoolCalendar.add')}
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                reimport.reset();
                setConfirmImport(true);
              }}
            >
              {t('admin.schoolCalendar.reimport')}
            </Button>
          </div>
          <h2>{t('admin.schoolCalendar.daysTitle', { count: days.length })}</h2>
          <ul className="course-list" aria-label={t('admin.schoolCalendar.daysLabel', { year })}>
            {days.map((day) => (
              <li key={day.id} className="course-list__item">
                <h3 className="course-list__name">{dayName(day, language)}</h3>
                <p className="course-list__meta">{formatRange(day.from, day.to)}</p>
                <p className="course-list__meta">
                  {t(`admin.schoolCalendar.scopes.${day.scope}`)}
                  {' · '}
                  {t(`admin.schoolCalendar.sources.${day.source}`)}
                </p>
                <OtherNames day={day} language={language} />
                <Button
                  variant="secondary"
                  onClick={() => {
                    remove.reset();
                    setToRemove(day);
                  }}
                >
                  {t('admin.schoolCalendar.remove')}{' '}
                  <span className="visually-hidden">{dayName(day, language)}</span>
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={toRemove !== null}
        destructive
        title={t('admin.schoolCalendar.confirmRemove', {
          name: toRemove ? dayName(toRemove, language) : '',
        })}
        confirmLabel={t('admin.schoolCalendar.confirmRemoveButton')}
        busy={remove.isPending}
        onCancel={() => {
          setToRemove(null);
        }}
        onConfirm={() => {
          if (toRemove) remove.mutate(toRemove);
        }}
      >
        <p>
          {toRemove?.source === 'official'
            ? t('admin.schoolCalendar.confirmRemoveOfficial')
            : t('admin.schoolCalendar.confirmRemoveText')}
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmImport}
        title={t('admin.schoolCalendar.confirmImport')}
        confirmLabel={t('admin.schoolCalendar.confirmImportButton')}
        busy={reimport.isPending}
        onCancel={() => {
          setConfirmImport(false);
        }}
        onConfirm={() => {
          reimport.mutate();
        }}
      >
        <p>{t('admin.schoolCalendar.confirmImportText')}</p>
      </ConfirmDialog>
    </>
  );
}

/** Los nombres en los otros idiomas, para revisar las traducciones de un vistazo. */
function OtherNames({ day, language }: { day: NonLectiveDay; language: string }) {
  const { t } = useTranslation();
  const others = (
    [
      ['es', day.name.es],
      ['ca-valencia', day.name.ca],
      ['en', day.name.en],
    ] as const
  ).filter(([code, name]) => code !== language && name);
  if (others.length === 0) return null;
  return (
    <p className="course-list__meta">
      {others.map(([code, name], index) => (
        <span key={code}>
          {index > 0 && ' · '}
          {t(`language.${code}`)}
          {': '}
          <span lang={code}>{name}</span>
        </span>
      ))}
    </p>
  );
}
