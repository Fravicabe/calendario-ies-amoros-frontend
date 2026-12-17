import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { ChevronLeftIcon, ChevronRightIcon, WarningIcon } from '../../components/icons';
import { Notice } from '../../components/Notice';
import { useSession } from '../auth/session';
import { useAllCourses } from '../calendar/api';
import {
  academicYearOfIso,
  addDays,
  daysInRange,
  isIsoDate,
  isWeekend,
  startOfWeek,
  todayIso,
} from '../calendar/dates';
import { useDateFormat } from '../calendar/format';
import { useWorkload, type WorkloadDay, type WorkloadWeek } from './api';
import '../calendar/calendar.css';
import './workload.css';

/** Semanas que se ven a la vez: unos dos meses, dentro del máximo que admite el backend. */
const WEEKS = 8;

/** 0 nada, 1 un elemento, 2 varios, 3 "Día cargado". */
function heatLevel(day: WorkloadDay): number {
  if (day.loaded) return 3;
  const total = day.exams + day.assignments;
  return total === 0 ? 0 : total === 1 ? 1 : 2;
}

/**
 * P3: carga de un curso por semanas y días, para elegir fecha sin saturar al grupo. Para
 * el profesorado de sus cursos y para la jefatura de estudios, de cualquiera.
 */
export function WorkloadPage() {
  const { t } = useTranslation();
  const format = useDateFormat();
  usePageTitle(t('nav.workload'));
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const today = todayIso();

  const fromParam = params.get('desde');
  const from = startOfWeek(isIsoDate(fromParam) ? fromParam : today);
  const to = addDays(from, WEEKS * 7 - 1);

  const user = session.data?.status === 'authenticated' ? session.data.user : null;
  const myCourses = session.data?.status === 'authenticated' ? session.data.courses : [];
  const isHead = user?.headOfStudies === true;
  const allCourses = useAllCourses(academicYearOfIso(from), isHead);
  const courses = isHead
    ? (allCourses.data ?? [])
    : myCourses.filter((c) => c.roles.some((r) => r === 'teacher' || r === 'tutor'));
  const courseParam = params.get('curso');
  const courseId = (courses.find((c) => c.id === courseParam) ?? courses[0])?.id;
  const workload = useWorkload(courseId, from, to);

  const update = (patch: Record<string, string | null>) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(patch)) {
          if (value === null || value === '') next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );
  };

  const counts = (load: { exams: number; assignments: number }) => {
    const parts = [
      load.exams > 0 ? t('workload.exams', { count: load.exams }) : '',
      load.assignments > 0 ? t('workload.assignments', { count: load.assignments }) : '',
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : t('workload.nothing');
  };

  const data = workload.data;
  const byDate = new Map((data?.days ?? []).map((d) => [d.date, d]));
  const firstWeek = daysInRange(from, addDays(from, 6)).filter((d) => !isWeekend(d));
  const calendarLink = (day: string) =>
    `/calendario?vista=semana&fecha=${day}${courseId ? `&curso=${courseId}` : ''}`;

  const dayCell = (day: string) => {
    const load = byDate.get(day);
    if (!load) return <td key={day} />;
    const off = load.nonLective;
    const level = off ? 'none' : String(heatLevel(load));
    return (
      <td
        key={day}
        className={`workload-day workload-heat-${level}`}
        aria-current={day === today ? 'date' : undefined}
      >
        <Link to={calendarLink(day)} className="workload-day__date">
          {format.short(day)}
        </Link>
        {off && <span className="workload-day__off">{off.name ?? t('workload.noClasses')}</span>}
        {/* En un festivo solo se dice la cifra si hay algo: una entrega que vence ese día cuenta. */}
        {(!off || load.exams + load.assignments > 0) && (
          <span className="workload-day__count">{counts(load)}</span>
        )}
        {load.loaded && (
          <strong className="workload-day__loaded">
            <WarningIcon size={14} />
            {t('workload.loaded')}
          </strong>
        )}
        {load.groupNotes > 0 && (
          <span className="workload-day__notes">
            {t('workload.groupNotes', { count: load.groupNotes })}
          </span>
        )}
      </td>
    );
  };

  /** Entregas que vencen en sábado o domingo: suman a la semana, pero esos días no se pintan. */
  const weekendAssignments = (week: WorkloadWeek) =>
    daysInRange(week.start, week.end)
      .filter(isWeekend)
      .reduce((sum, day) => sum + (byDate.get(day)?.assignments ?? 0), 0);

  const weekRow = (week: WorkloadWeek) => (
    <tr key={week.week}>
      <th scope="row">{format.range(week.start, week.end)}</th>
      {daysInRange(week.start, week.end)
        .filter((d) => !isWeekend(d))
        .map(dayCell)}
      <td className={week.overloaded ? 'workload-week workload-week--over' : 'workload-week'}>
        <span>{counts(week)}</span>
        {weekendAssignments(week) > 0 && (
          <span className="workload-day__notes">
            {t('workload.weekendAssignments', { count: weekendAssignments(week) })}
          </span>
        )}
        {week.overloaded && data && (
          <strong className="workload-day__loaded">
            <WarningIcon size={14} />
            {t('workload.overLimit', { max: data.limits.maxExamsPerWeek })}
          </strong>
        )}
      </td>
    </tr>
  );

  return (
    <div className="calendar-page workload-page">
      <div className="calendar-page__header">
        <h1>{t('nav.workload')}</h1>
      </div>
      <p className="workload-page__intro">{t('workload.intro')}</p>

      {courses.length > 1 && (
        <div className="calendar-filters">
          <label className="calendar-filter">
            <span className="calendar-filter__label">{t('calendar.filters.course')}</span>
            <select
              className="field__input"
              value={courseId ?? ''}
              onChange={(event) => {
                update({ curso: event.target.value });
              }}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <nav className="calendar-nav" aria-label={t('workload.nav.label')}>
        <button
          type="button"
          className="calendar-nav__arrow"
          aria-label={t('workload.nav.previous', { count: WEEKS })}
          onClick={() => {
            update({ desde: addDays(from, -WEEKS * 7) });
          }}
        >
          <ChevronLeftIcon />
        </button>
        <h2 className="calendar-nav__period" aria-live="polite">
          {format.range(from, to)}
        </h2>
        <button
          type="button"
          className="calendar-nav__arrow"
          aria-label={t('workload.nav.next', { count: WEEKS })}
          onClick={() => {
            update({ desde: addDays(from, WEEKS * 7) });
          }}
        >
          <ChevronRightIcon />
        </button>
        <Button
          variant="secondary"
          onClick={() => {
            update({ desde: null });
          }}
        >
          {t('calendar.nav.today')}
        </Button>
      </nav>

      {courses.length === 0 && !(isHead && allCourses.isPending) ? (
        <Notice tone="info">{t('workload.noCourses')}</Notice>
      ) : workload.isError && !data ? (
        <Notice tone="error">
          <p>{errorMessage(t, workload.error)}</p>
          <Button
            variant="secondary"
            onClick={() => {
              void workload.refetch();
            }}
          >
            {t('calendar.retry')}
          </Button>
        </Notice>
      ) : !data ? (
        <p role="status">{t('common.loading')}</p>
      ) : (
        <>
          <p className="workload-page__limits">
            {t('workload.limits', {
              week: data.limits.maxExamsPerWeek,
              day: data.limits.maxExamsPerDay,
              items: data.limits.maxItemsPerDay,
            })}
          </p>
          <ul className="workload-legend" aria-label={t('workload.legend.label')}>
            {(['1', '2', '3'] as const).map((level) => (
              <li key={level}>
                <span className={`workload-swatch workload-heat-${level}`} />
                {t(`workload.legend.level${level}`)}
              </li>
            ))}
            <li>
              <span className="workload-swatch workload-heat-none" />
              {t('workload.legend.none')}
            </li>
          </ul>
          <div
            className="workload-scroll"
            role="region"
            aria-labelledby="workload-caption"
            // Región desplazable: necesita foco para moverla con el teclado (WCAG 2.1.1).
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            aria-busy={workload.isFetching || undefined}
          >
            <table className="workload-table">
              <caption id="workload-caption" className="visually-hidden">
                {t('workload.caption', {
                  course: courses.find((c) => c.id === courseId)?.name ?? '',
                })}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t('workload.week')}</th>
                  {firstWeek.map((day) => (
                    <th key={day} scope="col">
                      {format.weekdayLong(day)}
                    </th>
                  ))}
                  <th scope="col">{t('workload.weekTotal')}</th>
                </tr>
              </thead>
              <tbody>{data.weeks.map(weekRow)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
