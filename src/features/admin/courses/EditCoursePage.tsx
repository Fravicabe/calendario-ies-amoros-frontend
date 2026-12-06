import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { Notice } from '../../../components/Notice';
import { TextField } from '../../../components/TextField';
import { adminKeys, useAllCourses, useTeachers, type Course } from '../api';
import type { CoursesPageState } from './CoursesPage';

/** Cambiar el nombre, el grado o la tutoría de un curso, o archivarlo. */
export function EditCoursePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const courses = useAllCourses();
  const course = courses.data?.find((c) => c.id === id);
  usePageTitle(
    course ? t('admin.editCourse.title', { name: course.name }) : t('admin.courses.title'),
  );

  if (courses.isPending) return <p role="status">{t('common.loading')}</p>;
  if (courses.isError) {
    return (
      <Notice tone="error" live="assertive">
        {errorMessage(t, courses.error)}
      </Notice>
    );
  }
  if (!course) {
    return (
      <>
        <h1>{t('admin.editCourse.notFound')}</h1>
        <p>
          <Link to="/admin/cursos">{t('admin.editCourse.backToList')}</Link>
        </p>
      </>
    );
  }
  return <EditCourseForm course={course} />;
}

interface Errors {
  name?: string;
  cycle?: string;
}

function EditCourseForm({ course }: { course: Course }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tutorId = useId();
  const teachers = useTeachers();
  const [name, setName] = useState(course.name);
  const [cycle, setCycle] = useState(course.cycle);
  const [level, setLevel] = useState(course.level);
  const [tutor, setTutor] = useState(course.tutorId ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [confirmArchive, setConfirmArchive] = useState(false);
  const back = `/admin/cursos?anio=${course.academicYear}`;

  const refresh = () => queryClient.invalidateQueries({ queryKey: adminKeys.allCourses });

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/courses/{id}', {
          params: { path: { id: course.id } },
          body: { name: name.trim(), cycle: cycle.trim(), level, tutorId: tutor || null },
        }),
      ),
    onSuccess: async (updated) => {
      await refresh();
      const state: CoursesPageState = { saved: updated.name };
      await navigate(back, { state });
    },
  });

  const archive = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/courses/{id}', {
          params: { path: { id: course.id } },
          body: { archived: true },
        }),
      ),
    onSuccess: async () => {
      await refresh();
      const state: CoursesPageState = { archived: { id: course.id, name: course.name } };
      await navigate(back, { state });
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = t('admin.newCourse.errors.name');
    if (!cycle.trim()) next.cycle = t('admin.newCourse.errors.cycle');
    setErrors(next);
    if (next.name || next.cycle) return;
    save.mutate();
  };

  // Un tutor desactivado sigue apareciendo si ya lo era, para no quitarlo sin querer.
  const options = (teachers.data ?? []).filter(
    (teacher) => teacher.status !== 'disabled' || teacher.id === course.tutorId,
  );
  const error = save.error ?? archive.error;

  return (
    <>
      <h1>{t('admin.editCourse.title', { name: course.name })}</h1>
      <p>{t('admin.editCourse.year', { year: course.academicYear })}</p>
      {error && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <TextField
          label={t('admin.newCourse.fields.name')}
          hint={t('admin.newCourse.hints.name')}
          required
          maxLength={60}
          autoComplete="off"
          value={name}
          error={errors.name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <TextField
          label={t('admin.newCourse.fields.cycle')}
          hint={t('admin.newCourse.hints.cycle')}
          required
          maxLength={20}
          autoComplete="off"
          value={cycle}
          error={errors.cycle}
          onChange={(event) => {
            setCycle(event.target.value);
          }}
        />
        <fieldset className="choice-group">
          <legend>{t('admin.newCourse.fields.level')}</legend>
          {(['medio', 'superior'] as const).map((option) => (
            <label key={option} className="choice">
              <input
                type="radio"
                name="level"
                value={option}
                checked={level === option}
                onChange={() => {
                  setLevel(option);
                }}
              />
              {t(`admin.courses.levels.${option}`)}
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor={tutorId} className="field__label">
            {t('admin.newCourse.fields.tutor')}
          </label>
          <select
            id={tutorId}
            className="field__input"
            value={tutor}
            disabled={!teachers.isSuccess}
            onChange={(event) => {
              setTutor(event.target.value);
            }}
          >
            <option value="">{t('admin.editCourse.noTutor')}</option>
            {options.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-actions">
          <Button type="submit" size="large" busy={save.isPending}>
            {t('admin.editCourse.save')}
          </Button>
        </div>
      </form>

      <h2>{t('admin.editCourse.archiveTitle')}</h2>
      <p>{t('admin.editCourse.archiveText')}</p>
      <Button
        variant="danger"
        size="large"
        onClick={() => {
          archive.reset();
          setConfirmArchive(true);
        }}
      >
        {t('admin.editCourse.archive')}
      </Button>
      <p>
        <Link to={back}>{t('admin.editCourse.cancel')}</Link>
      </p>

      <ConfirmDialog
        open={confirmArchive}
        destructive
        title={t('admin.editCourse.confirmTitle', { name: course.name })}
        confirmLabel={t('admin.editCourse.confirm')}
        busy={archive.isPending}
        onCancel={() => {
          setConfirmArchive(false);
        }}
        onConfirm={() => {
          archive.mutate(undefined, {
            onSettled: () => {
              setConfirmArchive(false);
            },
          });
        }}
      >
        <p>{t('admin.editCourse.confirmText')}</p>
      </ConfirmDialog>
    </>
  );
}
