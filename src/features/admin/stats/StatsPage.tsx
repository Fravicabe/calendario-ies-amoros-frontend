import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import { InfoIcon, WarningIcon } from '../../../components/icons';
import { Notice } from '../../../components/Notice';
import { useStats, type Stats } from '../api';
import { useAdminYear } from '../useAdminYear';
import { YearSelect } from '../YearSelect';
import { downloadText, statsToCsv } from './csv';
import './stats.css';

type Cell = Stats['workload']['courses'][number]['cells'][number];

/** Nivel de la escala de color: 0 vacío, 1 una entrada, 2 dos o tres, 3 cuatro o más. */
const heatLevel = (total: number) => (total === 0 ? 0 : total === 1 ? 1 : total <= 3 ? 2 : 3);

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

/**
 * Portada del panel (P7.6): resumen con estadísticas del centro para jefatura. Solo cifras
 * por curso y asignatura; los datos vienen ya agregados del backend.
 */
export function StatsPage() {
  const { t, i18n } = useTranslation();
  usePageTitle(t('admin.home.title'));
  const { year, years, setYear } = useAdminYear();
  const stats = useStats(year);

  return (
    <>
      <div className="stats-head">
        <div>
          <h1>{t('admin.home.title')}</h1>
          {stats.isSuccess && (
            <p className="stats-head__intro">
              {t('admin.stats.intro', {
                date: new Intl.DateTimeFormat(i18n.language, {
                  dateStyle: 'long',
                  timeZone: 'UTC',
                }).format(utc(stats.data.today)),
              })}
            </p>
          )}
        </div>
        <div className="stats-head__tools">
          <YearSelect value={year} years={years} onChange={setYear} />
          {stats.isSuccess && (
            <Button
              variant="secondary"
              onClick={() => {
                downloadText(
                  statsToCsv(stats.data, {
                    course: t('admin.stats.csv.course'),
                    weekStart: t('admin.stats.csv.weekStart'),
                    exams: t('admin.stats.csv.exams'),
                    assignments: t('admin.stats.csv.assignments'),
                    overLimit: t('admin.stats.csv.overLimit'),
                    yes: t('admin.stats.csv.yes'),
                    no: t('admin.stats.csv.no'),
                    withNotice: t('admin.stats.csv.withNotice'),
                    rescheduled: t('admin.stats.csv.rescheduled'),
                    subject: t('admin.stats.csv.subject'),
                  }),
                  t('admin.stats.csv.fileName', { year }),
                );
              }}
            >
              {t('admin.stats.download')}
            </Button>
          )}
        </div>
      </div>

      {stats.isPending && <p role="status">{t('common.loading')}</p>}
      {stats.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, stats.error)}
        </Notice>
      )}
      {stats.isSuccess && stats.data.workload.courses.length === 0 && (
        <Notice tone="info" title={t('admin.stats.emptyTitle')}>
          <p>
            {t('admin.stats.empty', { year })}{' '}
            <Link to="/admin/cursos">{t('admin.stats.addCourses')}</Link>
          </p>
        </Notice>
      )}
      {stats.isSuccess && stats.data.workload.courses.length > 0 && (
        <Dashboard stats={stats.data} />
      )}
    </>
  );
}

function Dashboard({ stats }: { stats: Stats }) {
  const { t, i18n } = useTranslation();
  const number = new Intl.NumberFormat(i18n.language);
  const percent = new Intl.NumberFormat(i18n.language, { style: 'percent' });
  const range = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const shortDate = new Intl.DateTimeFormat(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const weekLabel = (start: string, end: string) => range.formatRange(utc(start), utc(end));

  const next = stats.upcoming.next30Days.exams + stats.upcoming.next30Days.assignments;
  const previous = stats.upcoming.previous30Days.exams + stats.upcoming.previous30Days.assignments;
  const totalExams = stats.leadTime.courses.reduce((sum, c) => sum + c.exams, 0);
  const withNotice = stats.leadTime.courses.reduce((sum, c) => sum + c.withSevenDaysNotice, 0);
  const teachers = stats.accounts.teachers;
  const students = stats.accounts.students;
  const firstOverload = stats.alerts.overloadedWeeks[0];
  const maxPublished = Math.max(1, ...stats.publishedByWeek.map((w) => w.count));
  const diff = next - previous;

  const kpis = [
    {
      key: 'upcoming',
      value: number.format(next),
      note:
        diff === 0
          ? t('admin.stats.kpi.upcomingSame')
          : t(diff > 0 ? 'admin.stats.kpi.upcomingMore' : 'admin.stats.kpi.upcomingLess', {
              count: Math.abs(diff),
            }),
      warn: false,
    },
    {
      key: 'overloaded',
      value: number.format(stats.alerts.overloadedWeeks.length),
      note: firstOverload
        ? t('admin.stats.kpi.overloadedFirst', {
            course: firstOverload.name,
            week: weekLabel(firstOverload.start, firstOverload.end),
          })
        : t('admin.stats.kpi.overloadedNone'),
      warn: Boolean(firstOverload),
    },
    {
      key: 'notice',
      value: totalExams === 0 ? '—' : percent.format(withNotice / totalExams),
      note:
        stats.leadTime.medianDays === null
          ? t('admin.stats.kpi.noticeNone')
          : t('admin.stats.kpi.noticeMedian', {
              count: stats.leadTime.medianDays,
              days: number.format(stats.leadTime.medianDays),
            }),
      warn: false,
    },
    {
      key: 'accounts',
      value: t('admin.stats.kpi.ofTotal', {
        part: number.format(teachers.active),
        total: number.format(teachers.active + teachers.invited),
      }),
      note: t('admin.stats.kpi.accountsStudents', {
        part: number.format(students.active),
        total: number.format(students.active + students.invited),
      }),
      warn: false,
    },
  ] as const;

  const cellText = (cell: Cell) =>
    t('admin.stats.workload.cell', { exams: cell.exams, assignments: cell.assignments });

  return (
    <div className="stats">
      <ul className="stats-kpis" aria-label={t('admin.stats.kpi.label')}>
        {kpis.map((kpi) => (
          <li key={kpi.key} className="stats-card stats-kpi">
            <span className="stats-kpi__label">{t(`admin.stats.kpi.${kpi.key}`)}</span>
            <span className="stats-kpi__value">{kpi.value}</span>
            <span
              className={kpi.warn ? 'stats-kpi__note stats-kpi__note--warn' : 'stats-kpi__note'}
            >
              {kpi.warn && <WarningIcon size={16} />}
              {kpi.note}
            </span>
          </li>
        ))}
      </ul>

      <section className="stats-card" aria-labelledby="stats-workload">
        <div className="stats-card__head">
          <h2 id="stats-workload">{t('admin.stats.workload.title')}</h2>
          <ul className="stats-legend" aria-label={t('admin.stats.legend')}>
            <li>
              <span className="stats-swatch stats-heat-1" />
              {t('admin.stats.workload.legend1')}
            </li>
            <li>
              <span className="stats-swatch stats-heat-2" />
              {t('admin.stats.workload.legend2')}
            </li>
            <li>
              <span className="stats-swatch stats-heat-3" />
              {t('admin.stats.workload.legend3')}
            </li>
            <li className="stats-legend__warn">
              <WarningIcon size={16} />
              {t('admin.stats.workload.overLimit', { max: stats.limits.maxExamsPerWeek })}
            </li>
          </ul>
        </div>
        <div
          className="stats-scroll"
          role="region"
          aria-labelledby="stats-workload"
          // Región desplazable: necesita foco para moverla con el teclado (WCAG 2.1.1).
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
        >
          <table className="stats-heatmap">
            <caption className="visually-hidden">{t('admin.stats.workload.caption')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('admin.stats.csv.course')}</th>
                {stats.workload.weeks.map((week) => (
                  <th key={week.week} scope="col">
                    {weekLabel(week.start, week.end)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.workload.courses.map((course) => (
                <tr key={course.courseId}>
                  <th scope="row">{course.name}</th>
                  {course.cells.map((cell, i) => {
                    const week = stats.workload.weeks[i];
                    if (week && !week.lective) {
                      return (
                        <td key={week.week} className="stats-heat-none">
                          {t('admin.stats.workload.noClasses')}
                        </td>
                      );
                    }
                    const total = cell.exams + cell.assignments;
                    return (
                      <td
                        key={week?.week ?? i}
                        className={`stats-heat-${String(heatLevel(total))}${cell.overloaded ? ' stats-heat--over' : ''}`}
                      >
                        <span className="stats-heat__count">{number.format(total)}</span>
                        <span className="visually-hidden">{cellText(cell)}</span>
                        {cell.overloaded && (
                          <span className="stats-heat__warn">
                            <WarningIcon size={14} />
                            <span className="visually-hidden">
                              {t('admin.stats.workload.overLimit', {
                                max: stats.limits.maxExamsPerWeek,
                              })}
                            </span>
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="stats-row">
        <section className="stats-card" aria-labelledby="stats-published">
          <h2 id="stats-published">{t('admin.stats.published.title')}</h2>
          <p className="stats-card__hint">{t('admin.stats.published.hint')}</p>
          <ol className="stats-bars">
            {stats.publishedByWeek.map((week) => (
              <li key={week.week}>
                <span className="stats-bars__value">{number.format(week.count)}</span>
                <span
                  className="stats-bars__bar"
                  style={{ height: `${String(Math.round((week.count / maxPublished) * 100))}%` }}
                />
                <span className="stats-bars__label">
                  <span className="visually-hidden">{t('admin.stats.published.weekOf')} </span>
                  {range.format(utc(week.start))}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="stats-card" aria-labelledby="stats-lead">
          <h2 id="stats-lead">{t('admin.stats.lead.title')}</h2>
          <div
            className="stats-scroll"
            role="region"
            aria-labelledby="stats-lead"
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
          >
            <table className="stats-table">
              <thead>
                <tr>
                  <th scope="col">{t('admin.stats.csv.course')}</th>
                  <th scope="col">{t('admin.stats.csv.exams')}</th>
                  <th scope="col">{t('admin.stats.csv.withNotice')}</th>
                  <th scope="col">{t('admin.stats.csv.rescheduled')}</th>
                </tr>
              </thead>
              <tbody>
                {stats.leadTime.courses.map((course) => (
                  <tr key={course.courseId}>
                    <th scope="row">{course.name}</th>
                    <td>{number.format(course.exams)}</td>
                    <td>
                      {course.exams === 0
                        ? '—'
                        : percent.format(course.withSevenDaysNotice / course.exams)}
                    </td>
                    <td>{number.format(course.rescheduled)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="stats-row">
        <SubjectsByCourse stats={stats} />

        <section className="stats-card" aria-labelledby="stats-alerts">
          <h2 id="stats-alerts">{t('admin.stats.alerts.title')}</h2>
          <Alerts stats={stats} weekLabel={weekLabel} dayLabel={(d) => shortDate.format(utc(d))} />
        </section>
      </div>
    </div>
  );
}

/**
 * Exámenes y entregas de cada asignatura dentro de un curso: jefatura elige el curso, porque
 * mezclar todas las asignaturas del centro no deja ver dónde se acumulan.
 */
function SubjectsByCourse({ stats }: { stats: Stats }) {
  const { t } = useTranslation();
  const selectId = useId();
  const courses = stats.subjectsByCourse;
  // Por defecto, el primer curso que ya tiene algo; si ninguno, el primero.
  const [chosen, setChosen] = useState<string | null>(null);
  const courseId =
    (chosen && courses.some((c) => c.courseId === chosen) ? chosen : null) ??
    courses.find((c) => c.subjects.length > 0)?.courseId ??
    courses[0]?.courseId;
  const course = courses.find((c) => c.courseId === courseId);
  const subjects = course?.subjects ?? [];
  const maxSubject = Math.max(1, ...subjects.map((s) => s.exams));

  return (
    <section className="stats-card" aria-labelledby="stats-subjects">
      <div className="stats-card__head">
        <h2 id="stats-subjects">{t('admin.stats.subjects.title')}</h2>
        {courses.length > 0 && (
          <div className="field stats-card__field">
            <label htmlFor={selectId} className="field__label">
              {t('admin.stats.subjects.course')}
            </label>
            <select
              id={selectId}
              className="field__input"
              value={courseId}
              onChange={(event) => {
                setChosen(event.target.value);
              }}
            >
              {courses.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {subjects.length === 0 ? (
        <p>{t('admin.stats.subjects.empty')}</p>
      ) : (
        <ul
          className="stats-hbars"
          aria-label={t('admin.stats.subjects.listOf', { course: course?.name })}
        >
          {subjects.map((subject) => (
            <li key={subject.subjectId}>
              <span className="stats-hbars__name">{subject.name}</span>
              <span className="stats-hbars__track">
                <span
                  className="stats-hbars__bar"
                  style={{
                    width: `${String(Math.round((subject.exams / maxSubject) * 100))}%`,
                  }}
                />
              </span>
              <span className="stats-hbars__value">
                {t('admin.stats.subjects.value', {
                  exams: subject.exams,
                  assignments: subject.assignments,
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Alerts({
  stats,
  weekLabel,
  dayLabel,
}: {
  stats: Stats;
  weekLabel: (start: string, end: string) => string;
  dayLabel: (date: string) => string;
}) {
  const { t } = useTranslation();
  const { overloadedWeeks, nonLectiveEntries, coursesWithoutTutor, staleInvitations } =
    stats.alerts;
  const items = [
    ...overloadedWeeks.map((w) => ({
      key: `over-${w.courseId}-${w.week}`,
      warn: true,
      text: t('admin.stats.alerts.overloaded', {
        course: w.name,
        week: weekLabel(w.start, w.end),
        count: w.exams,
        max: stats.limits.maxExamsPerWeek,
      }),
      link: null,
    })),
    ...nonLectiveEntries.map((e) => ({
      key: `day-${e.courseId}-${e.date}-${e.type}`,
      warn: true,
      text: t(
        e.type === 'exam'
          ? 'admin.stats.alerts.nonLectiveExam'
          : 'admin.stats.alerts.nonLectiveAssignment',
        { course: e.name, day: dayLabel(e.date) },
      ),
      link: null,
    })),
    ...(staleInvitations > 0
      ? [
          {
            key: 'invitations',
            warn: false,
            text: t('admin.stats.alerts.staleInvitations', { count: staleInvitations }),
            link: { to: '/admin/profesorado', label: t('admin.stats.alerts.goTeachers') },
          },
        ]
      : []),
    ...coursesWithoutTutor.map((c) => ({
      key: `tutor-${c.courseId}`,
      warn: false,
      text: t('admin.stats.alerts.noTutor', { course: c.name }),
      link: { to: `/admin/cursos/${c.courseId}`, label: t('admin.stats.alerts.goCourse') },
    })),
  ];

  if (items.length === 0) return <p>{t('admin.stats.alerts.none')}</p>;
  return (
    <ul className="stats-alerts">
      {items.map((item) => (
        <li key={item.key} className={item.warn ? 'stats-alert stats-alert--warn' : 'stats-alert'}>
          {item.warn ? <WarningIcon /> : <InfoIcon />}
          <span>
            <span className="visually-hidden">
              {item.warn ? t('admin.stats.alerts.warning') : t('admin.stats.alerts.info')}
            </span>
            {item.text}
            {item.link && (
              <>
                {' '}
                <Link to={item.link.to}>{item.link.label}</Link>
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
