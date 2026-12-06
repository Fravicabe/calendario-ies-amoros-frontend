import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { Notice } from '../../components/Notice';
import { SESSION_KEY } from '../auth/session';
import { useMySubjects } from '../calendar/api';

/**
 * Quien imparte una asignatura deja (o no) al delegado y al subdelegado publicar exámenes y
 * entregas de ella (P6). Cada casilla se guarda al marcarla; se quita igual de fácil.
 */
export function DelegateSubjectsForm({
  courseId,
  teacherId,
  allowed,
}: {
  courseId: string;
  teacherId: string;
  /** Asignaturas del curso que ya tienen el permiso. */
  allowed: readonly { id: string }[];
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const queryClient = useQueryClient();
  const subjects = useMySubjects(courseId, teacherId);
  const toggle = useMutation({
    mutationFn: ({ subjectId, allow }: { subjectId: string; allow: boolean }) => {
      const params = { params: { path: { id: courseId, subjectId } } };
      return unwrap(
        allow
          ? api.PUT('/courses/{id}/delegate-subjects/{subjectId}', params)
          : api.DELETE('/courses/{id}/delegate-subjects/{subjectId}', params),
      );
    },
    // El permiso viaja con los cursos de la sesión.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION_KEY }),
  });

  if (!subjects.isSuccess || subjects.data.length === 0) return null;
  const isAllowed = (id: string) => allowed.some((s) => s.id === id);

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>{t('courseAdmin.delegateSubjects.title')}</h2>
      <p>{t('courseAdmin.delegateSubjects.intro')}</p>
      {toggle.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, toggle.error)}
        </Notice>
      )}
      <ul className="delegate-subjects">
        {subjects.data.map((subject) => (
          <li key={subject.id}>
            <label className="delegate-subjects__option">
              <input
                type="checkbox"
                checked={isAllowed(subject.id)}
                disabled={toggle.isPending}
                onChange={(event) => {
                  toggle.mutate({ subjectId: subject.id, allow: event.target.checked });
                }}
              />
              {t('courseAdmin.delegateSubjects.option', { subject: subject.name })}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
