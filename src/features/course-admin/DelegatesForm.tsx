import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { courseAdminKeys, useCourse, type CourseStudent } from './api';

/**
 * El tutor nombra delegado y subdelegado entre el alumnado con la cuenta activa del curso.
 * Pueden publicar notas para el grupo, pero no crear exámenes ni entregas.
 */
export function DelegatesForm({
  courseId,
  students,
}: {
  courseId: string;
  students: CourseStudent[];
}) {
  const { t } = useTranslation();
  const course = useCourse(courseId);
  if (course.isPending) return <p role="status">{t('common.loading')}</p>;
  if (course.isError || !course.data) {
    return (
      <Notice tone="error" live="assertive">
        {errorMessage(t, course.error)}
      </Notice>
    );
  }
  return (
    <Form
      courseId={courseId}
      students={students}
      initial={{
        delegateId: course.data.delegateId ?? '',
        subdelegateId: course.data.subdelegateId ?? '',
      }}
    />
  );
}

interface Values {
  delegateId: string;
  subdelegateId: string;
}

function Form({
  courseId,
  students,
  initial,
}: {
  courseId: string;
  students: CourseStudent[];
  initial: Values;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const delegateId = useId();
  const subdelegateId = useId();
  const [values, setValues] = useState<Values>(initial);
  const [sameError, setSameError] = useState(false);
  const eligible = students.filter(
    (student) =>
      student.status === 'active' ||
      student.id === initial.delegateId ||
      student.id === initial.subdelegateId,
  );

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/courses/{id}/delegates', {
          params: { path: { id: courseId } },
          body: {
            delegateId: values.delegateId || null,
            subdelegateId: values.subdelegateId || null,
          },
        }),
      ),
    onSuccess: (course) => {
      queryClient.setQueryData(courseAdminKeys.course(courseId), course);
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const same = values.delegateId !== '' && values.delegateId === values.subdelegateId;
    setSameError(same);
    if (!same) save.mutate();
  };

  const select = (id: string, field: keyof Values, label: string) => (
    <div className="field">
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      <select
        id={id}
        className="field__input"
        value={values[field]}
        aria-invalid={field === 'subdelegateId' && sameError ? true : undefined}
        aria-describedby={field === 'subdelegateId' && sameError ? `${id}-error` : undefined}
        onChange={(event) => {
          save.reset();
          setValues((previous) => ({ ...previous, [field]: event.target.value }));
        }}
      >
        <option value="">{t('courseAdmin.delegates.nobody')}</option>
        {eligible.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}
          </option>
        ))}
      </select>
      {field === 'subdelegateId' && sameError && (
        <p id={`${id}-error`} className="field__error">
          {t('courseAdmin.delegates.same')}
        </p>
      )}
    </div>
  );

  return (
    <section aria-labelledby={`${delegateId}-title`}>
      <h2 id={`${delegateId}-title`}>{t('courseAdmin.delegates.title')}</h2>
      <p>{t('courseAdmin.delegates.intro')}</p>
      {save.isSuccess && (
        <Notice tone="success" live="polite">
          {t('courseAdmin.delegates.saved')}
        </Notice>
      )}
      {save.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, save.error)}
        </Notice>
      )}
      <form noValidate onSubmit={onSubmit}>
        {select(delegateId, 'delegateId', t('courseAdmin.delegates.delegate'))}
        {select(subdelegateId, 'subdelegateId', t('courseAdmin.delegates.subdelegate'))}
        <Button type="submit" busy={save.isPending}>
          {t('courseAdmin.delegates.save')}
        </Button>
      </form>
    </section>
  );
}
