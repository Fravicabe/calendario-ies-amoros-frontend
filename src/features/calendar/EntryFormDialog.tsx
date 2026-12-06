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
import { useDateFormat } from './format';
import {
  CREATABLE_TYPES,
  emptyDraft,
  draftFromEntry,
  validateDraft,
  type CreatableType,
  type EntryDraft,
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
      date: string;
    }
  | { mode: 'edit'; entry: Entry }
);

/**
 * Publicar o editar un examen, una entrega o un evento. Si el backend avisa de un día sin
 * clase o de que se supera el límite de carga, se explica aquí mismo y se puede elegir otra
 * fecha o guardar igualmente.
 */
export function EntryFormDialog(props: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const ids = { course: useId(), subject: useId(), description: useId() };
  const dateRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<EntryDraft>(() =>
    props.mode === 'edit'
      ? draftFromEntry(props.entry)
      : emptyDraft(props.date, props.courses.length === 1 ? (props.courses[0]?.id ?? '') : ''),
  );
  const [errors, setErrors] = useState<Partial<Record<keyof EntryDraft, string>>>({});
  const [warning, setWarning] = useState<SaveWarning | null>(null);
  const [confirmed, setConfirmed] = useState({ nonLective: false, overload: false });
  const create = useCreateEntry();
  const update = useUpdateEntry();
  const mutation = props.mode === 'create' ? create : update;
  const delegateSubjects = props.mode === 'create' ? props.delegateSubjects : undefined;
  // El alumnado no puede pedir la lista de asignaturas: el delegado usa las de su sesión.
  const subjects = useMySubjects(
    props.mode === 'create' && !delegateSubjects ? draft.courseId : '',
    props.mode === 'create' ? props.teacherId : '',
  );
  const subjectOptions = delegateSubjects
    ? (delegateSubjects[draft.courseId] ?? [])
    : (subjects.data ?? []);
  const noSubjects = delegateSubjects
    ? subjectOptions.length === 0
    : subjects.isSuccess && subjects.data.length === 0;
  const types = delegateSubjects
    ? CREATABLE_TYPES.filter((type) => type !== 'event')
    : CREATABLE_TYPES;

  const change = (patch: Partial<EntryDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    // Si cambia la fecha o el tipo, los avisos anteriores ya no valen.
    if ('date' in patch || 'type' in patch || 'courseId' in patch) {
      setWarning(null);
      setConfirmed({ nonLective: false, overload: false });
    }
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
        courseId: draft.courseId,
        ...(draft.subjectId ? { subjectId: draft.subjectId } : {}),
        ...(draft.endDate && draft.endDate !== draft.date ? { endDate: draft.endDate } : {}),
        ...(draft.time ? { time: draft.time } : {}),
        ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
        ...confirm,
      };
      create.mutate(body, {
        onSuccess: () => {
          props.onSaved(t('calendar.form.created', { title }));
        },
        onError,
      });
    } else {
      const body: UpdateEntry = {
        title,
        date: draft.date,
        endDate: draft.endDate && draft.endDate !== draft.date ? draft.endDate : null,
        time: draft.time || null,
        description: draft.description.trim() || null,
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
    const next = validateDraft(draft, props.mode);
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
          ? t('calendar.form.newTitle')
          : t('calendar.form.editTitle', { title: props.entry.title })
      }
      actions={
        <>
          <Button variant="secondary" onClick={props.onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} busy={mutation.isPending} disabled={warning !== null}>
            {props.mode === 'create' ? t('calendar.form.create') : t('calendar.form.save')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={onSubmit} className="entry-form">
        {props.mode === 'create' && (
          <>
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
                      change({ type: type satisfies CreatableType });
                    }}
                  />
                  {t(`calendar.types.${type}`)}
                </label>
              ))}
            </fieldset>
            {props.courses.length > 1 && (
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
                    change({ courseId: event.target.value, subjectId: '' });
                  }}
                >
                  <option value="">{t('calendar.form.course')}</option>
                  {props.courses.map((course) => (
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
            {draft.courseId && (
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
                  value={draft.subjectId}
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
        <TextField
          label={t('calendar.form.title')}
          hint={t('calendar.form.titleHint')}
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
