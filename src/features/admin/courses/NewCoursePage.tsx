import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import { Notice } from '../../../components/Notice';
import { TextField } from '../../../components/TextField';
import { academicYearOf, shiftAcademicYear } from '../academic-year';
import { adminKeys, useTeachers, type Course } from '../api';
import type { CoursesPageState } from './CoursesPage';

const STEPS = ['name', 'tutor', 'review'] as const;
type Step = (typeof STEPS)[number];

interface Draft {
  name: string;
  cycle: string;
  level: Course['level'];
  academicYear: string;
  /** "" = se decide más tarde. */
  tutorId: string;
}

interface Errors {
  name?: string;
  cycle?: string;
}

/**
 * Asistente de 3 pasos para añadir un curso (P7): nombre, tutor y revisión. Cada paso
 * tiene su propio título, que recibe el foco al cambiar para que el lector de pantalla
 * anuncie dónde se está.
 */
export function NewCoursePage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.newCourse.title'));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const current = academicYearOf(new Date());
  const years = [current, shiftAcademicYear(current, 1)];
  const requested = params.get('anio');

  const [step, setStep] = useState<Step>('name');
  const [draft, setDraft] = useState<Draft>({
    name: '',
    cycle: '',
    level: 'superior',
    academicYear: requested && years.includes(requested) ? requested : current,
    tutorId: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const update = (changes: Partial<Draft>) => {
    setDraft((previous) => ({ ...previous, ...changes }));
  };

  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  const teachers = useTeachers();
  const tutor = teachers.data?.find((teacher) => teacher.id === draft.tutorId);

  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/courses', {
          body: {
            name: draft.name.trim(),
            cycle: draft.cycle.trim(),
            level: draft.level,
            academicYear: draft.academicYear,
            tutorId: draft.tutorId || null,
          },
        }),
      ),
    onSuccess: async (course) => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.courses(course.academicYear) });
      const state: CoursesPageState = { created: course.name };
      await navigate(`/admin/cursos?anio=${course.academicYear}`, { state });
    },
  });

  const index = STEPS.indexOf(step);
  const goTo = (next: Step) => {
    create.reset();
    setStep(next);
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === 'name') {
      const next: Errors = {};
      if (!draft.name.trim()) next.name = t('admin.newCourse.errors.name');
      if (!draft.cycle.trim()) next.cycle = t('admin.newCourse.errors.cycle');
      setErrors(next);
      if (next.name || next.cycle) return;
      goTo('tutor');
    } else if (step === 'tutor') {
      goTo('review');
    } else {
      create.mutate();
    }
  };

  const stepTitle = t(`admin.newCourse.steps.${step}`);

  return (
    <>
      <h1>{t('admin.newCourse.title')}</h1>
      <ol className="wizard-steps" aria-label={t('admin.newCourse.progress')}>
        {STEPS.map((name, position) => (
          <li key={name} aria-current={name === step ? 'step' : undefined}>
            {t('admin.newCourse.stepOf', { current: position + 1, total: STEPS.length })}
            {': '}
            {t(`admin.newCourse.steps.${name}`)}
          </li>
        ))}
      </ol>

      <form noValidate onSubmit={onSubmit}>
        <h2 ref={heading} tabIndex={-1} className="wizard-step">
          {t('admin.newCourse.stepOf', { current: index + 1, total: STEPS.length })}
          {': '}
          {stepTitle}
        </h2>

        {step === 'name' && (
          <NameStep draft={draft} errors={errors} years={years} onChange={update} />
        )}
        {step === 'tutor' && (
          <TutorStep
            value={draft.tutorId}
            teachers={teachers}
            onChange={(tutorId) => {
              update({ tutorId });
            }}
          />
        )}
        {step === 'review' && (
          <>
            <p>{t('admin.newCourse.reviewIntro')}</p>
            <dl className="summary">
              <dt>{t('admin.newCourse.fields.name')}</dt>
              <dd>{draft.name.trim()}</dd>
              <dt>{t('admin.newCourse.fields.cycle')}</dt>
              <dd>{draft.cycle.trim()}</dd>
              <dt>{t('admin.newCourse.fields.level')}</dt>
              <dd>{t(`admin.courses.levels.${draft.level}`)}</dd>
              <dt>{t('admin.newCourse.fields.year')}</dt>
              <dd>{draft.academicYear}</dd>
              <dt>{t('admin.newCourse.fields.tutor')}</dt>
              <dd>{tutor?.name ?? t('admin.newCourse.tutorLater')}</dd>
            </dl>
            {create.isError && (
              <Notice tone="error" live="assertive">
                {errorMessage(t, create.error)}
              </Notice>
            )}
          </>
        )}

        <div className="admin-actions">
          {index > 0 && (
            <Button
              variant="secondary"
              size="large"
              disabled={create.isPending}
              onClick={() => {
                goTo(STEPS[index - 1] ?? 'name');
              }}
            >
              {t('admin.newCourse.back')}
            </Button>
          )}
          <Button type="submit" size="large" busy={create.isPending}>
            {step === 'review' ? t('admin.newCourse.create') : t('admin.newCourse.next')}
          </Button>
        </div>
      </form>
      <p>
        <Link to={`/admin/cursos?anio=${draft.academicYear}`}>{t('admin.newCourse.cancel')}</Link>
      </p>
    </>
  );
}

function NameStep({
  draft,
  errors,
  years,
  onChange,
}: {
  draft: Draft;
  errors: Errors;
  years: string[];
  onChange: (changes: Partial<Draft>) => void;
}) {
  const { t } = useTranslation();
  const yearId = useId();
  return (
    <>
      <TextField
        label={t('admin.newCourse.fields.name')}
        hint={t('admin.newCourse.hints.name')}
        required
        maxLength={60}
        autoComplete="off"
        value={draft.name}
        error={errors.name}
        onChange={(event) => {
          onChange({ name: event.target.value });
        }}
      />
      <TextField
        label={t('admin.newCourse.fields.cycle')}
        hint={t('admin.newCourse.hints.cycle')}
        required
        maxLength={20}
        autoComplete="off"
        value={draft.cycle}
        error={errors.cycle}
        onChange={(event) => {
          onChange({ cycle: event.target.value });
        }}
      />
      <fieldset className="choice-group">
        <legend>{t('admin.newCourse.fields.level')}</legend>
        {(['medio', 'superior'] as const).map((level) => (
          <label key={level} className="choice">
            <input
              type="radio"
              name="level"
              value={level}
              checked={draft.level === level}
              onChange={() => {
                onChange({ level });
              }}
            />
            {t(`admin.courses.levels.${level}`)}
          </label>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor={yearId} className="field__label">
          {t('admin.newCourse.fields.year')}
        </label>
        <select
          id={yearId}
          className="field__input"
          value={draft.academicYear}
          onChange={(event) => {
            onChange({ academicYear: event.target.value });
          }}
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

function TutorStep({
  value,
  teachers,
  onChange,
}: {
  value: string;
  teachers: ReturnType<typeof useTeachers>;
  onChange: (tutorId: string) => void;
}) {
  const { t } = useTranslation();
  if (teachers.isPending) return <p role="status">{t('common.loading')}</p>;
  if (teachers.isError) {
    return (
      <Notice tone="error" live="assertive">
        {errorMessage(t, teachers.error)}
      </Notice>
    );
  }
  const available = teachers.data.filter((teacher) => teacher.status !== 'disabled');
  return (
    <>
      {available.length === 0 && <Notice tone="info">{t('admin.newCourse.noTeachers')}</Notice>}
      <fieldset className="choice-group">
        <legend>{t('admin.newCourse.fields.tutor')}</legend>
        <label className="choice">
          <input
            type="radio"
            name="tutor"
            value=""
            checked={value === ''}
            onChange={() => {
              onChange('');
            }}
          />
          {t('admin.newCourse.tutorLater')}
        </label>
        {available.map((teacher) => (
          <label key={teacher.id} className="choice">
            <input
              type="radio"
              name="tutor"
              value={teacher.id}
              checked={value === teacher.id}
              onChange={() => {
                onChange(teacher.id);
              }}
            />
            <span>
              {teacher.name} <span className="choice__hint">{teacher.email}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </>
  );
}
