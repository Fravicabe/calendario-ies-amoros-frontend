import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, PrinterIcon } from '../../components/icons';
import { Notice } from '../../components/Notice';
import type { Language } from '../../i18n';
import { useSession } from '../auth/session';
import {
  ENTRY_TYPES,
  isEntryType,
  useCalendar,
  saveWarning,
  useAllCourses,
  useUpdateEntry,
  useMySubjects,
  useSchoolCalendar,
  useTeacherSubjectIds,
  type Entry,
  type SaveWarning,
} from './api';
import { AgendaView } from './AgendaView';
import { CalendarLegend } from './CalendarLegend';
import { addDays, academicYearOfIso, daysInRange, diffDays, isIsoDate, todayIso } from './dates';
import { EntryDialog } from './EntryDialog';
import { EntryFormDialog } from './EntryFormDialog';
import { useDateFormat } from './format';
import { dayInfo, entriesByDay, isView, shiftAnchor, viewRange, type CalendarView } from './model';
import { MonthView } from './MonthView';
import { courseMarks } from './course-mark';
import { SearchPanel } from './SearchPanel';
import { SubjectFilter } from './SubjectFilter';
import { ALL_PARAM, MINE_PARAM, parseSelection } from './subject-selection';
import { UpcomingPanel } from './UpcomingPanel';
import { LegacyHints } from '../legacy/LegacyHints';
import './calendar.css';

interface CourseOption {
  id: string;
  name: string;
}

/** En pantallas estrechas se empieza por la lista: el mes no cabe con texto legible. */
function defaultView(): CalendarView {
  const narrow =
    typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 40rem)').matches;
  return narrow ? 'lista' : 'mes';
}

interface MoveConfirm {
  confirmNonLective?: true;
  confirmOverload?: true;
}

type Open =
  | { kind: 'detail'; entry: Entry; subject?: string | undefined }
  | { kind: 'edit'; entry: Entry }
  | { kind: 'duplicate'; entry: Entry }
  | { kind: 'create' }
  | null;

/**
 * P1/P2: calendario del curso. El estado (vista, fecha y filtros) va en la dirección, así
 * se puede recargar o compartir sin perderlo.
 */
export function CalendarPage() {
  const { t, i18n } = useTranslation();
  const format = useDateFormat();
  usePageTitle(t('calendar.title'));
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<Open>(null);
  const [status, setStatus] = useState('');
  // Cursos que se ocultan desde la leyenda cuando se ven varios a la vez.
  const [hiddenCourses, setHiddenCourses] = useState<string[]>([]);
  const updateEntry = useUpdateEntry();
  const [move, setMove] = useState<{
    entry: Entry;
    date: string;
    warning: SaveWarning;
    confirm: MoveConfirm;
  } | null>(null);
  const today = todayIso();

  /** Cambia la fecha de una entrada arrastrada; una duración de varios días se conserva. */
  const moveEntry = (entry: Entry, date: string, confirm: MoveConfirm = {}) => {
    const endDate =
      entry.endDate !== entry.date ? addDays(entry.endDate, diffDays(entry.date, date)) : null;
    updateEntry.mutate(
      { id: entry.id, body: { date, endDate, ...confirm } },
      {
        onSuccess: () => {
          setMove(null);
          setStatus(t('calendar.move.moved', { title: entry.title, date: format.full(date) }));
        },
        onError: (error) => {
          const warning = saveWarning(error);
          if (warning) {
            setMove({ entry, date, warning, confirm });
          } else {
            setMove(null);
            setStatus(t('calendar.move.failed', { title: entry.title }));
          }
        },
      },
    );
  };

  const viewParam = params.get('vista');
  const view: CalendarView = isView(viewParam) ? viewParam : defaultView();
  const dateParam = params.get('fecha');
  const anchor = isIsoDate(dateParam) ? dateParam : today;
  const typeParam = params.get('tipo');
  const type = isEntryType(typeParam) ? typeParam : undefined;

  const user = session.data?.status === 'authenticated' ? session.data.user : null;
  const myCourses = session.data?.status === 'authenticated' ? session.data.courses : [];
  // La jefatura de estudios ve y publica en todos los cursos del año (P9).
  const isHead = user?.headOfStudies === true;
  const allCourses = useAllCourses(academicYearOfIso(anchor), isHead);
  const courses: CourseOption[] = isHead ? (allCourses.data ?? []) : myCourses;
  const courseParam = params.get('curso');
  const courseId = courses.some((c) => c.id === courseParam)
    ? (courseParam ?? undefined)
    : undefined;
  const teachingCourses: CourseOption[] = isHead
    ? courses
    : myCourses.filter(
        (c) => user?.role === 'teacher' && c.roles.some((r) => r === 'teacher' || r === 'tutor'),
      );
  // Delegado o subdelegado: escribe notas del grupo y, con permiso del profesorado de una
  // asignatura, publica también sus exámenes y entregas.
  const groupCourses = myCourses.filter(
    (c) => user?.role === 'student' && c.roles.some((r) => r === 'delegate' || r === 'subdelegate'),
  );
  const delegateCourses = groupCourses.filter((c) => c.delegateSubjects.length > 0);
  const creatableCourses: CourseOption[] =
    delegateCourses.length > 0 ? delegateCourses : teachingCourses;
  // Duplicar: solo exámenes, entregas y eventos, y si hay otro curso donde publicarlos.
  const duplicateCourses = (entry: Entry) =>
    creatableCourses.filter((c) => c.id !== entry.courseId);
  const canDuplicate = (entry: Entry) =>
    entry.canEdit &&
    (entry.type === 'exam' || entry.type === 'assignment' || entry.type === 'event') &&
    duplicateCourses(entry).length > 0;
  // Filtro por asignatura, dentro del curso elegido (o del único curso, como el alumnado).
  const isStaff = user?.role === 'teacher';
  const subjectCourse = courseId ?? (courses.length === 1 ? courses[0]?.id : undefined);
  const courseSubjects = useMySubjects(
    (isStaff || user?.role === 'student') && subjectCourse ? subjectCourse : '',
    null,
  );
  const subjectParam = params.get('asignatura');
  // «Mis asignaturas»: lo que imparte el profesor, en todos sus cursos. Sin curso elegido es
  // lo que se ve de entrada, para no cargar la vista; en un curso, de entrada se ve todo,
  // que es como se ve la carga real del grupo.
  const teacherSubjects = useTeacherSubjectIds(user?.id ?? '', academicYearOfIso(anchor), isStaff);
  const mySubjectIds = new Set(teacherSubjects.data ?? []);
  const canFilterMine = subjectCourse
    ? (courseSubjects.data?.some((s) => mySubjectIds.has(s.id)) ?? false)
    : mySubjectIds.size > 0;
  // Asignaturas elegidas una a una (?asignatura=id1,id2, solo las de ese curso), «mias» o
  // «todas».
  const selectionOptions = {
    subjects: subjectCourse ? (courseSubjects.data ?? []) : [],
    canMine: canFilterMine,
    mineByDefault: !courseId,
  };
  const selection = parseSelection(subjectParam, selectionOptions);
  const subjectParamRef = useRef(subjectParam);
  useEffect(() => {
    subjectParamRef.current = subjectParam;
  }, [subjectParam]);
  const onlyMine = selection.kind === 'mine';
  const pickedIds = selection.kind === 'some' ? selection.ids : [];
  const shownSubjects =
    selection.kind === 'some'
      ? new Set(pickedIds)
      : selection.kind === 'mine'
        ? mySubjectIds
        : null;

  const range = viewRange(view, anchor);
  const calendar = useCalendar({ ...range, courseId, type });
  const school = useSchoolCalendar(academicYearOfIso(anchor));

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

  const days = daysInRange(range.from, range.to);
  // Con un filtro de asignaturas se quitan las demás; lo que no es de ninguna (eventos,
  // notas) se sigue viendo.
  const allItems = (calendar.data?.items ?? []).filter(
    (e) => !shownSubjects || !e.subjectId || shownSubjects.has(e.subjectId),
  );
  const items = allItems.filter((e) => !e.courseId || !hiddenCourses.includes(e.courseId));
  const byDay = entriesByDay(items, days);
  const subjectList = (calendar.data?.subjects ?? []).filter(
    (s) => !shownSubjects || shownSubjects.has(s.id),
  );
  const subjects = new Map(subjectList.map((s) => [s.id, s]));
  const courseNames = new Map(courses.map((c) => [c.id, c.name]));
  // El curso solo se marca si se ven varios a la vez: etiqueta corta con su color y, como
  // los colores de asignatura se repiten entre cursos, sin punto de asignatura.
  const showCourses = !courseId && courses.length > 1;
  const marks = new Map(courseMarks(courses).map((m) => [m.id, m]));
  const courseOf = (entry: Entry) =>
    showCourses && entry.courseId ? marks.get(entry.courseId) : undefined;
  const info = dayInfo(school.data, i18n.language as Language);
  const subjectName = (entry: Entry) =>
    entry.subjectId ? subjects.get(entry.subjectId)?.name : undefined;
  const subjectColor = (entry: Entry) =>
    entry.subjectId ? subjects.get(entry.subjectId)?.color : undefined;

  const period =
    view === 'semana'
      ? t('calendar.weekRange', { range: format.range(range.from, range.to) })
      : format.month(anchor);
  const isWeek = view === 'semana';

  const canSeeHistory = (entry: Entry) =>
    !!entry.courseId &&
    (isHead ||
      myCourses.some(
        (c) => c.id === entry.courseId && c.roles.some((r) => r === 'teacher' || r === 'tutor'),
      ));

  const printScope = [
    courses.find((c) => c.id === courseId)?.name,
    selection.kind === 'some'
      ? courseSubjects.data
          ?.filter((sub) => pickedIds.includes(sub.id))
          .map((sub) => sub.name)
          .join(', ')
      : onlyMine
        ? t('calendar.filters.mySubjects')
        : undefined,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="calendar-page">
      <div className="calendar-page__header">
        <h1>{t('calendar.title')}</h1>
        <Button
          variant="secondary"
          onClick={() => {
            window.print();
          }}
        >
          <PrinterIcon size={18} />
          {t('calendar.print.button')}
        </Button>
        {/* Cualquiera puede apuntar notas personales. */}
        {user && (
          <Button
            onClick={() => {
              setStatus('');
              setOpen({ kind: 'create' });
            }}
          >
            <PlusIcon size={18} />
            {t('calendar.new')}
          </Button>
        )}
      </div>

      {user && <LegacyHints courseId={courseId} />}
      {user && <UpcomingPanel today={today} courseId={courseId} courseOf={courseOf} />}
      {user && (
        <SearchPanel
          courseId={courseId}
          courseOf={courseOf}
          onOpen={(entry, subject) => {
            // El calendario se mueve a esa fecha, para verla en contexto al cerrar.
            update({ fecha: entry.date });
            setOpen({ kind: 'detail', entry, subject });
          }}
        />
      )}

      <div className="calendar-toolbar">
        <div className="calendar-views" role="group" aria-label={t('calendar.views.label')}>
          {(['mes', 'semana', 'lista'] as const).map((v) => (
            <button
              key={v}
              type="button"
              className="calendar-views__button"
              aria-pressed={view === v}
              onClick={() => {
                update({ vista: v });
              }}
            >
              {t(`calendar.views.${v === 'mes' ? 'month' : v === 'semana' ? 'week' : 'list'}`)}
            </button>
          ))}
        </div>
        <div className="calendar-filters">
          {courses.length > 1 && (
            <label className="calendar-filter">
              <span className="calendar-filter__label">{t('calendar.filters.course')}</span>
              <select
                className="field__input"
                value={courseId ?? ''}
                onChange={(event) => {
                  // La asignatura es de un curso: al cambiar de curso deja de valer.
                  update({ curso: event.target.value, asignatura: null });
                }}
              >
                <option value="">
                  {t(isHead ? 'calendar.filters.everyCourse' : 'calendar.filters.allCourses')}
                </option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!subjectCourse && canFilterMine && (
            <label className="calendar-filter">
              <span className="calendar-filter__label">{t('calendar.filters.subject')}</span>
              <select
                className="field__input"
                value={onlyMine ? MINE_PARAM : ALL_PARAM}
                onChange={(event) => {
                  update({ asignatura: event.target.value });
                }}
              >
                <option value={MINE_PARAM}>{t('calendar.filters.mySubjects')}</option>
                <option value={ALL_PARAM}>{t('calendar.filters.allSubjects')}</option>
              </select>
            </label>
          )}
          {subjectCourse && courseSubjects.data && courseSubjects.data.length > 0 && (
            <SubjectFilter
              subjects={courseSubjects.data}
              mine={
                canFilterMine
                  ? courseSubjects.data.filter((s) => mySubjectIds.has(s.id)).map((s) => s.id)
                  : []
              }
              value={selection}
              onChange={(next) => {
                // Sobre el último valor pedido, aunque la dirección aún no se haya
                // actualizado: así dos clics seguidos no se pisan.
                const value = next(parseSelection(subjectParamRef.current, selectionOptions));
                subjectParamRef.current = value;
                update({ asignatura: value });
              }}
            />
          )}
          <label className="calendar-filter">
            <span className="calendar-filter__label">{t('calendar.filters.type')}</span>
            <select
              className="field__input"
              value={type ?? ''}
              onChange={(event) => {
                update({ tipo: event.target.value });
              }}
            >
              <option value="">{t('calendar.filters.allTypes')}</option>
              {ENTRY_TYPES.map((entryType) => (
                <option key={entryType} value={entryType}>
                  {t(`calendar.typesPlural.${entryType}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {printScope && <p className="print-only">{printScope}</p>}

      <nav className="calendar-nav" aria-label={t('calendar.nav.label')}>
        <button
          type="button"
          className="calendar-nav__arrow"
          aria-label={isWeek ? t('calendar.nav.previousWeek') : t('calendar.nav.previousMonth')}
          onClick={() => {
            update({ fecha: shiftAnchor(view, anchor, -1) });
          }}
        >
          <ChevronLeftIcon />
        </button>
        <h2 className="calendar-nav__period" aria-live="polite">
          {period}
        </h2>
        <button
          type="button"
          className="calendar-nav__arrow"
          aria-label={isWeek ? t('calendar.nav.nextWeek') : t('calendar.nav.nextMonth')}
          onClick={() => {
            update({ fecha: shiftAnchor(view, anchor, 1) });
          }}
        >
          <ChevronRightIcon />
        </button>
        <Button
          variant="secondary"
          onClick={() => {
            update({ fecha: null });
          }}
        >
          {t('calendar.nav.today')}
        </Button>
      </nav>

      <p role="status" className="calendar-page__status">
        {status}
      </p>

      {courses.length === 0 && user?.role !== 'admin' && !isHead && (
        <Notice tone="info">{t('calendar.noCourses')}</Notice>
      )}

      {calendar.isError && !calendar.data ? (
        <Notice tone="error">
          <p>{errorMessage(t, calendar.error)}</p>
          <Button
            variant="secondary"
            onClick={() => {
              void calendar.refetch();
            }}
          >
            {t('calendar.retry')}
          </Button>
        </Notice>
      ) : calendar.isPending ? (
        <p role="status">{t('common.loading')}</p>
      ) : (
        <div className="calendar-body" aria-busy={calendar.isFetching || undefined}>
          {view === 'mes' ? (
            <MonthView
              anchor={anchor}
              today={today}
              byDay={byDay}
              dayInfo={info}
              subjectName={subjectName}
              subjectColor={subjectColor}
              courseOf={courseOf}
              onOpen={(entry) => {
                setOpen({ kind: 'detail', entry });
              }}
              onMove={(entry, day) => {
                moveEntry(entry, day);
              }}
            />
          ) : (
            <AgendaView
              days={days}
              today={today}
              byDay={byDay}
              dayInfo={info}
              showEmptyDays={isWeek}
              emptyText={
                isWeek
                  ? t('calendar.emptyWeek')
                  : t('calendar.emptyMonth', { month: format.month(anchor) })
              }
              subjectName={subjectName}
              subjectColor={subjectColor}
              courseOf={courseOf}
              onOpen={(entry) => {
                setOpen({ kind: 'detail', entry });
              }}
            />
          )}
          {allItems.length > 0 && (
            <CalendarLegend
              subjects={showCourses ? [] : subjectList}
              courses={
                showCourses
                  ? [...marks.values()].filter((m) => allItems.some((e) => e.courseId === m.id))
                  : []
              }
              hiddenCourses={hiddenCourses}
              onToggleCourse={(id) => {
                setHiddenCourses((list) =>
                  list.includes(id) ? list.filter((c) => c !== id) : [...list, id],
                );
              }}
            />
          )}
        </div>
      )}

      {open?.kind === 'detail' && (
        <EntryDialog
          entry={open.entry}
          subjectName={subjectName(open.entry) ?? open.subject}
          courseName={open.entry.courseId ? courseNames.get(open.entry.courseId) : undefined}
          canSeeHistory={canSeeHistory(open.entry)}
          onClose={() => {
            setOpen(null);
          }}
          onEdit={(entry) => {
            setOpen({ kind: 'edit', entry });
          }}
          onDeleted={(title) => {
            setOpen(null);
            setStatus(t('calendar.detail.deleted', { title }));
          }}
          onHiddenChanged={(message) => {
            setOpen(null);
            setStatus(message);
          }}
          onDuplicate={
            canDuplicate(open.entry)
              ? (entry) => {
                  setOpen({ kind: 'duplicate', entry });
                }
              : undefined
          }
          onDoneChanged={(message) => {
            setOpen(null);
            setStatus(message);
          }}
        />
      )}
      {move && (
        <ConfirmDialog
          open
          title={t('calendar.move.title', { title: move.entry.title })}
          confirmLabel={t('calendar.move.confirm')}
          busy={updateEntry.isPending}
          onCancel={() => {
            setMove(null);
          }}
          onConfirm={() => {
            moveEntry(move.entry, move.date, {
              ...move.confirm,
              ...(move.warning.code === 'NON_LECTIVE_DAY'
                ? { confirmNonLective: true }
                : { confirmOverload: true }),
            });
          }}
        >
          {move.warning.code === 'NON_LECTIVE_DAY' ? (
            <p>
              {t(`calendar.form.warning.${move.warning.reason}`, {
                date: format.full(move.warning.date),
                name: move.warning.name ?? '',
              })}
            </p>
          ) : (
            move.warning.overloads.map((overload) => (
              <p key={overload.limit}>
                {t(`calendar.form.warning.${overload.limit}`, {
                  count: overload.count,
                  max: overload.max,
                })}
              </p>
            ))
          )}
        </ConfirmDialog>
      )}
      {open?.kind === 'edit' && (
        <EntryFormDialog
          mode="edit"
          entry={open.entry}
          allowEvent={isStaff && (isHead || open.entry.authorId === user.id)}
          onClose={() => {
            setOpen(null);
          }}
          onSaved={(message) => {
            setOpen(null);
            setStatus(message);
          }}
        />
      )}
      {open?.kind === 'duplicate' && user && (
        <EntryFormDialog
          mode="create"
          template={open.entry}
          courses={duplicateCourses(open.entry)}
          teacherId={isHead ? null : user.id}
          delegateSubjects={
            delegateCourses.length > 0
              ? Object.fromEntries(delegateCourses.map((c) => [c.id, c.delegateSubjects]))
              : undefined
          }
          groupCourses={[]}
          date={open.entry.date}
          onClose={() => {
            setOpen(null);
          }}
          onSaved={(message) => {
            setOpen(null);
            setStatus(message);
          }}
        />
      )}
      {open?.kind === 'create' && user && (
        <EntryFormDialog
          mode="create"
          courses={creatableCourses.map((c) => ({ id: c.id, name: c.name }))}
          teacherId={isHead ? null : user.id}
          delegateSubjects={
            delegateCourses.length > 0
              ? Object.fromEntries(delegateCourses.map((c) => [c.id, c.delegateSubjects]))
              : undefined
          }
          groupCourses={groupCourses.map((c) => ({ id: c.id, name: c.name }))}
          date={anchor >= today ? anchor : today}
          onClose={() => {
            setOpen(null);
          }}
          onSaved={(message) => {
            setOpen(null);
            setStatus(message);
          }}
        />
      )}
    </div>
  );
}
