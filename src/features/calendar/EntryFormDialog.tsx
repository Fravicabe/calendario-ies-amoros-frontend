import { useId, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import {
  saveWarning,
  useCreateEntry,
  useMySubjects,
  useUpdateEntry,
  type CreateEntry,
  type Entry,
  type SaveWarning,
  type UpdateEntry,
} from './api';
import { MAX_ENTRY_DAYS, addDays, isIsoDate, nearbyYearsBounds, todayIso } from './dates';
import { useDateFormat } from './format';
import {
  CREATABLE_TYPES,
  emptyDraft,
  draftFromEntry,
  validateDraft,
  type CreatableType,
  type EntryDraft,
  type NoteAudience,
} from './form-model';

interface CourseOption {
  id: string;
  name: string;
}

type Props = {
  onClose: () => void;
  onSaved: (message: string) => void;
} & (
  | {
      mode: 'create';
      courses: CourseOption[];
      /** Solo sus asignaturas; `null` = todas (jefatura de estudios). */
      teacherId: string | null;
      /**
       * Delegado o subdelegado: asignaturas con permiso en cada curso. Solo puede publicar
       * exámenes y entregas de esas asignaturas.
       */
      delegateSubjects?: Record<string, { id: string; name: string }[]> | undefined;
      /** Cursos en los que es delegado o subdelegado: puede escribir notas del grupo. */
      groupCourses: CourseOption[];
      date: string;
      /** Duplicar: copia de esta entrada en otro curso. Solo cambia el curso (y la asignatura). */
      template?: Entry | undefined;
    }
  | {
      mode: 'edit';
      entry: Entry;
      /** Si puede convertirla en evento (profesorado de su curso o jefatura). */
      allowEvent: boolean;
    }
);

const SUBJECT_TYPES: readonly CreatableType[] = ['exam', 'assignment', 'event'];
const AUDIENCES: readonly NoteAudience[] = ['course', 'teachers'];
/** Tipos que se pueden corregir al editar, como en el backend. Las notas no cambian de tipo. */
const RETYPABLE_TYPES = ['exam', 'assignment', 'event'] as const;
type RetypableType = (typeof RETYPABLE_TYPES)[number];

function isRetypable(type: CreatableType): type is RetypableType {
  return RETYPABLE_TYPES.some((t) => t === type);
}

/**
 * Tipos a los que se puede corregir una entrada al editarla: examen y entrega necesitan
 * asignatura (no se puede elegir al editar) y evento solo si puede crear eventos.
 */
function editableTypes(entry: Entry, allowEvent: boolean): CreatableType[] {
  if (!isRetypable(entry.type)) return [];
  return RETYPABLE_TYPES.filter(
    (type) =>
      type === entry.type || (type === 'event' ? allowEvent : entry.subjectId !== undefined),
  );
}

/** Tipos que puede crear cada cual; la nota personal, cualquiera. */
function creatableTypes(props: {
  courses: CourseOption[];
  groupCourses: CourseOption[];
  delegateSubjects?: unknown;
}): CreatableType[] {
  return CREATABLE_TYPES.filter((type) => {
    switch (type) {
      case 'exam':
      case 'assignment':
        return props.courses.length > 0;
      case 'event':
        return props.courses.length > 0 && !props.delegateSubjects;
      case 'group_note':
        return props.groupCourses.length > 0;
      case 'personal_note':
        return true;
    }
  });
}

/**
 * Publicar o editar un examen, una entrega, un evento o una nota. Si el backend avisa de un día sin
 * clase o de que se supera el límite de carga, se explica aquí mismo y se puede elegir otra
 * fecha o guardar igualmente.
 */
export function EntryFormDialog(props: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const ids = { course: useId(), subject: useId(), description: useId() };
  const dateRef = useRef<HTMLDivElement>(null);
  const template = props.mode === 'create' ? props.template : undefined;
  const types: CreatableType[] =
    props.mode !== 'create'
      ? editableTypes(props.entry, props.allowEvent)
      : template
        ? [template.type]
        : creatableTypes(props);
  // Cursos que se ofrecen para cada tipo: la nota personal no va en ningún curso.
  const coursesFor = (type: CreatableType): CourseOption[] => {
    if (props.mode !== 'create' || type === 'personal_note') return [];
    return type === 'group_note' ? props.groupCourses : props.courses;
  };
  const [draft, setDraft] = useState<EntryDraft>(() => {
    if (props.mode === 'edit') return draftFromEntry(props.entry);
    const type = types[0] ?? 'personal_note';
    const options = coursesFor(type);
    if (template) {
      return {
        ...draftFromEntry(template),
        courseId: options.length === 1 ? (options[0]?.id ?? '') : '',
      };
    }
    return emptyDraft(props.date, options.length === 1 ? (options[0]?.id ?? '') : '', type);
  });
  const [errors, setErrors] = useState<Partial<Record<keyof EntryDraft, string>>>({});
  const [warning, setWarning] = useState<SaveWarning | null>(null);
  const [confirmed, setConfirmed] = useState({ nonLective: false, overload: false });
  const create = useCreateEntry();
  const update = useUpdateEntry();
  const mutation = props.mode === 'create' ? create : update;
  const delegateSubjects = props.mode === 'create' ? props.delegateSubjects : undefined;
  const usesSubject = SUBJECT_TYPES.includes(draft.type);
  // El alumnado no puede pedir la lista de asignaturas: el delegado usa las de su sesión.
  const subjects = useMySubjects(
    props.mode === 'create' && !delegateSubjects && usesSubject ? draft.courseId : '',
    props.mode === 'create' ? props.teacherId : '',
  );
  const subjectOptions = delegateSubjects
    ? (delegateSubjects[draft.courseId] ?? [])
    : (subjects.data ?? []);
  const noSubjects = delegateSubjects
    ? subjectOptions.length === 0
    : subjects.isSuccess && subjects.data.length === 0;
  // Si la asignatura de la copia no se imparte en el curso elegido, no queda elegida.
  const subjectValue = subjectOptions.some((s) => s.id === draft.subjectId) ? draft.subjectId : '';
  const courseOptions = coursesFor(draft.type);
  const isNote = draft.type === 'personal_note' || draft.type === 'group_note';
  // Límites del selector de fecha (el backend los vuelve a comprobar).
  const nearby =
    props.mode === 'create' && draft.type === 'personal_note'
      ? nearbyYearsBounds(todayIso())
      : undefined;
  const maxEndDate = isIsoDate(draft.date) ? addDays(draft.date, MAX_ENTRY_DAYS - 1) : undefined;

  const change = (patch: Partial<EntryDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    // Si cambia la fecha o el tipo, los avisos anteriores ya no valen.
    if ('date' in patch || 'type' in patch || 'courseId' in patch) {
      setWarning(null);
      setConfirmed({ nonLective: false, overload: false });
    }
  };

  const chooseType = (type: CreatableType) => {
    // Al editar, el curso y la asignatura no cambian.
    if (props.mode === 'edit') {
      change({ type });
      return;
    }
    const options = coursesFor(type);
    // El curso elegido se mantiene si también vale para el nuevo tipo.
    const keep = options.some((c) => c.id === draft.courseId);
    const courseId = keep ? draft.courseId : options.length === 1 ? (options[0]?.id ?? '') : '';
    change({
      type,
      courseId,
      subjectId: keep && SUBJECT_TYPES.includes(type) ? draft.subjectId : '',
    });
  };

  const save = (flags: { nonLective: boolean; overload: boolean }) => {
    const confirm = {
      ...(flags.nonLective ? { confirmNonLective: true } : {}),
      ...(flags.overload ? { confirmOverload: true } : {}),
    };
    const onError = (error: unknown) => {
      setWarning(saveWarning(error));
    };
    const title = draft.title.trim();
    if (props.mode === 'create') {
      const body: CreateEntry = {
        type: draft.type,
        title,
        date: draft.date,
        ...(draft.type === 'personal_note' ? {} : { courseId: draft.courseId }),
        ...(usesSubject && draft.subjectId ? { subjectId: draft.subjectId } : {}),
        ...(draft.type === 'group_note' ? { visibility: draft.audience } : {}),
        ...(draft.endDate && draft.endDate !== draft.date ? { endDate: draft.endDate } : {}),
        ...(draft.time ? { time: draft.time } : {}),
        ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
        ...(draft.link.trim() ? { link: draft.link.trim() } : {}),
        ...confirm,
      };
      create.mutate(body, {
        onSuccess: () => {
          props.onSaved(
            t(draft.type === 'personal_note' ? 'calendar.form.saved' : 'calendar.form.created', {
              title,
            }),
          );
        },
        onError,
      });
    } else {
      const body: UpdateEntry = {
        ...(draft.type !== props.entry.type && isRetypable(draft.type) ? { type: draft.type } : {}),
        title,
        date: draft.date,
        endDate: draft.endDate && draft.endDate !== draft.date ? draft.endDate : null,
        time: draft.time || null,
        description: draft.description.trim() || null,
        link: draft.link.trim() || null,
        ...(draft.type === 'group_note' ? { visibility: draft.audience } : {}),
        ...confirm,
      };
      update.mutate(
        { id: props.entry.id, body },
        {
          onSuccess: () => {
            props.onSaved(t('calendar.form.saved', { title }));
          },
          onError,
        },
      );
    }
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = validateDraft(
      template && usesSubject && subjectValue !== draft.subjectId
        ? { ...draft, subjectId: '' }
        : draft,
      props.mode,
    );
    setErrors(
      Object.fromEntries(Object.entries(next).map(([k, v]) => [k, t(`calendar.form.errors.${v}`)])),
    );
    if (Object.keys(next).length > 0) return;
    save(confirmed);
  };

  const accept = () => {
    if (!warning) return;
    const flags =
      warning.code === 'NON_LECTIVE_DAY'
        ? { ...confirmed, nonLective: true }
        : { ...confirmed, overload: true };
    setConfirmed(flags);
    setWarning(null);
    save(flags);
  };

  const chooseAnother = () => {
    setWarning(null);
    dateRef.current?.querySelector('input')?.focus();
  };

  const needsSubject = draft.type === 'exam' || draft.type === 'assignment';
  const formId = useId();

  return (
    <Dialog
      open
      onClose={props.onClose}
      title={
        props.mode === 'create'
          ? template
            ? t('calendar.form.duplicateTitle', { title: template.title })
            : t('calendar.form.newTitle')
          : t('calendar.form.editTitle', { title: props.entry.title })
      }
      actions={
        <>
          <Button variant="secondary" onClick={props.onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} busy={mutation.isPending} disabled={warning !== null}>
            {props.mode === 'create' && draft.type !== 'personal_note'
              ? t('calendar.form.create')
              : t('calendar.form.save')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={onSubmit} className="entry-form">
        {types.length > 1 && (
          <fieldset className="entry-form__types">
            <legend>{t('calendar.form.type')}</legend>
            {types.map((type) => (
              <label key={type} className={`entry-form__type entry--${type}`}>
                <input
                  type="radio"
                  name="type"
                  value={type}
                  checked={draft.type === type}
                  onChange={() => {
                    chooseType(type);
                  }}
                />
                {t(`calendar.types.${type}`)}
              </label>
            ))}
          </fieldset>
        )}
        {props.mode === 'create' && (
          <>
            {draft.type === 'personal_note' && (
              <p className="field__hint">{t('calendar.form.personalHint')}</p>
            )}
            {(courseOptions.length > 1 || (template && courseOptions.length > 0)) && (
              <div
                className={['field', errors.courseId ? 'field--invalid' : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                <label htmlFor={ids.course} className="field__label">
                  {t('calendar.form.course')}
                </label>
                <select
                  id={ids.course}
                  className="field__input"
                  value={draft.courseId}
                  aria-invalid={errors.courseId ? true : undefined}
                  aria-describedby={errors.courseId ? `${ids.course}-error` : undefined}
                  onChange={(event) => {
                    // Al duplicar se propone la misma asignatura (p. ej. IPE, que está en varios cursos).
                    change({ courseId: event.target.value, subjectId: template?.subjectId ?? '' });
                  }}
                >
                  <option value="">{t('calendar.form.course')}</option>
                  {courseOptions.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name}
                    </option>
                  ))}
                </select>
                {errors.courseId && (
                  <p id={`${ids.course}-error`} className="field__error">
                    {errors.courseId}
                  </p>
                )}
              </div>
            )}
            {draft.courseId && usesSubject && (
              <div
                className={['field', errors.subjectId ? 'field--invalid' : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                <label htmlFor={ids.subject} className="field__label">
                  {needsSubject ? t('calendar.form.subject') : t('calendar.form.subjectOptional')}
                </label>
                <select
                  id={ids.subject}
                  className="field__input"
                  value={subjectValue}
                  aria-invalid={errors.subjectId ? true : undefined}
                  aria-describedby={errors.subjectId ? `${ids.subject}-error` : undefined}
                  onChange={(event) => {
                    change({ subjectId: event.target.value });
                  }}
                >
                  <option value="">
                    {needsSubject ? t('calendar.form.chooseSubject') : t('calendar.form.noSubject')}
                  </option>
                  {subjectOptions.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
                {noSubjects && <p className="field__hint">{t('calendar.form.noSubjects')}</p>}
                {errors.subjectId && (
                  <p id={`${ids.subject}-error`} className="field__error">
                    {errors.subjectId}
                  </p>
                )}
              </div>
            )}
          </>
        )}
        {draft.type === 'group_note' && (
          <fieldset className="entry-form__audience">
            <legend>{t('calendar.form.audience.legend')}</legend>
            {AUDIENCES.map((audience) => (
              <label key={audience}>
                <input
                  type="radio"
                  name="audience"
                  value={audience}
                  checked={draft.audience === audience}
                  onChange={() => {
                    change({ audience });
                  }}
                />
                {t(`calendar.form.audience.${audience}`)}
              </label>
            ))}
          </fieldset>
        )}
        <TextField
          label={t('calendar.form.title')}
          hint={isNote ? t('calendar.form.titleHintNote') : t('calendar.form.titleHint')}
          required
          maxLength={120}
          value={draft.title}
          error={errors.title}
          onChange={(event) => {
            change({ title: event.target.value });
          }}
        />
        <div className="entry-form__dates" ref={dateRef}>
          <TextField
            type="date"
            label={t('calendar.form.date')}
            required
            min={nearby?.first}
            max={nearby?.last}
            value={draft.date}
            error={errors.date}
            onChange={(event) => {
              change({ date: event.target.value });
            }}
          />
          <TextField
            type="time"
            label={t('calendar.form.time')}
            value={draft.time}
            onChange={(event) => {
              change({ time: event.target.value });
            }}
          />
        </div>
        <TextField
          type="date"
          label={t('calendar.form.endDate')}
          min={draft.date}
          max={maxEndDate}
          value={draft.endDate}
          error={errors.endDate}
          onChange={(event) => {
            change({ endDate: event.target.value });
          }}
        />
        <div
          className={['field', errors.description ? 'field--invalid' : '']
            .filter(Boolean)
            .join(' ')}
        >
          <label htmlFor={ids.description} className="field__label">
            {t('calendar.form.description')}
          </label>
          <textarea
            id={ids.description}
            className="field__input entry-form__description"
            rows={3}
            maxLength={2000}
            value={draft.description}
            onChange={(event) => {
              change({ description: event.target.value });
            }}
          />
        </div>
        <TextField
          type="url"
          inputMode="url"
          label={t('calendar.form.link')}
          hint={t('calendar.form.linkHint')}
          maxLength={500}
          value={draft.link}
          error={errors.link}
          onChange={(event) => {
            change({ link: event.target.value });
          }}
        />
        {warning && (
          <Notice tone="warning" live="assertive" title={t('calendar.form.warning.title')}>
            {warning.code === 'NON_LECTIVE_DAY' ? (
              <p>
                {t(`calendar.form.warning.${warning.reason}`, {
                  date: format.full(warning.date),
                  name: warning.name ?? '',
                })}
              </p>
            ) : (
              warning.overloads.map((overload) => (
                <p key={overload.limit}>
                  {t(`calendar.form.warning.${overload.limit}`, {
                    count: overload.count,
                    max: overload.max,
                  })}
                </p>
              ))
            )}
            <div className="entry-form__warning-actions">
              <Button variant="secondary" onClick={chooseAnother}>
                {t('calendar.form.warning.chooseAnother')}
              </Button>
              <Button onClick={accept} busy={mutation.isPending}>
                {t('calendar.form.warning.saveAnyway')}
              </Button>
            </div>
          </Notice>
        )}
        {mutation.isError && !warning && !saveWarning(mutation.error) && (
          <Notice tone="error" live="assertive">
            {errorMessage(t, mutation.error)}
          </Notice>
        )}
      </form>
    </Dialog>
  );
}
