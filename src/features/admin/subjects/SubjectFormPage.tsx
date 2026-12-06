import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import { Notice } from '../../../components/Notice';
import { TextField } from '../../../components/TextField';
import { adminKeys, useCourses, useSubjects, useTeachers, type Subject } from '../api';
import { useAdminYear } from '../useAdminYear';
import type { SubjectsPageState } from './SubjectsPage';

/**
 * Añadir o cambiar una asignatura: nombre, cursos donde se imparte y profesorado.
 * Un profesor puede dar la misma asignatura en varios cursos (por ejemplo, IPE).
 */
export function SubjectFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { year } = useAdminYear();
  const subjects = useSubjects(year);

  if (!id) return <SubjectForm year={year} />;
  if (subjects.isPending) return <p role="status">{t('common.loading')}</p>;
  if (subjects.isError) {
    return (
      <Notice tone="error" live="assertive">
        {errorMessage(t, subjects.error)}
      </Notice>
    );
  }
  const subject = subjects.data.find((s) => s.id === id);
  if (!subject) {
    return (
      <>
        <h1>{t('admin.subjectForm.notFound')}</h1>
        <p>
          <Link to={`/admin/asignaturas?anio=${year}`}>{t('admin.subjectForm.cancel')}</Link>
        </p>
      </>
    );
  }
  return <SubjectForm year={year} subject={subject} />;
}

function SubjectForm({ year, subject }: { year: string; subject?: Subject }) {
  const { t } = useTranslation();
  const title = subject
    ? t('admin.subjectForm.editTitle', { name: subject.name })
    : t('admin.subjectForm.newTitle');
  usePageTitle(title);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const courses = useCourses(year);
  const teachers = useTeachers();
  const [name, setName] = useState(subject?.name ?? '');
  const [courseIds, setCourseIds] = useState<string[]>(subject?.courseIds ?? []);
  const [teacherIds, setTeacherIds] = useState<string[]>(subject?.teacherIds ?? []);
  const [nameError, setNameError] = useState<string>();

  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), courseIds, teacherIds };
      return subject
        ? unwrap(api.PATCH('/subjects/{id}', { params: { path: { id: subject.id } }, body }))
        : unwrap(api.POST('/subjects', { body: { ...body, academicYear: year } }));
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.subjects(year) });
      const state: SubjectsPageState = { saved: saved.name };
      await navigate(`/admin/asignaturas?anio=${year}`, { state });
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const error = name.trim() ? undefined : t('admin.subjectForm.errors.name');
    setNameError(error);
    if (!error) save.mutate();
  };

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  // Un profesor desactivado sigue apareciendo si ya daba la asignatura, para poder quitarlo.
  const teacherOptions = (teachers.data ?? []).filter(
    (teacher) => teacher.status !== 'disabled' || teacherIds.includes(teacher.id),
  );

  return (
    <>
      <h1>{title}</h1>
      <p>{t('admin.subjectForm.year', { year })}</p>
      {save.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, save.error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        <TextField
          label={t('admin.subjectForm.fields.name')}
          hint={t('admin.subjectForm.hints.name')}
          required
          maxLength={100}
          autoComplete="off"
          value={name}
          error={nameError}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <fieldset className="choice-group">
          <legend>{t('admin.subjectForm.fields.courses')}</legend>
          {courses.isPending && <p role="status">{t('common.loading')}</p>}
          {courses.isSuccess && courses.data.length === 0 && (
            <p>{t('admin.subjectForm.noCourses')}</p>
          )}
          {courses.data?.map((course) => (
            <label key={course.id} className="choice">
              <input
                type="checkbox"
                checked={courseIds.includes(course.id)}
                onChange={() => {
                  setCourseIds((previous) => toggle(previous, course.id));
                }}
              />
              {course.name}
            </label>
          ))}
        </fieldset>
        <fieldset className="choice-group">
          <legend>{t('admin.subjectForm.fields.teachers')}</legend>
          {teachers.isPending && <p role="status">{t('common.loading')}</p>}
          {teachers.isSuccess && teacherOptions.length === 0 && (
            <p>{t('admin.subjectForm.noTeachers')}</p>
          )}
          {teacherOptions.map((teacher) => (
            <label key={teacher.id} className="choice">
              <input
                type="checkbox"
                checked={teacherIds.includes(teacher.id)}
                onChange={() => {
                  setTeacherIds((previous) => toggle(previous, teacher.id));
                }}
              />
              {teacher.name}
            </label>
          ))}
        </fieldset>
        <div className="admin-actions">
          <Button type="submit" size="large" busy={save.isPending}>
            {subject ? t('admin.subjectForm.save') : t('admin.subjectForm.create')}
          </Button>
        </div>
      </form>
      <p>
        <Link to={`/admin/asignaturas?anio=${year}`}>{t('admin.subjectForm.cancel')}</Link>
      </p>
    </>
  );
}
