import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { Notice } from '../../components/Notice';
import { SESSION_KEY } from '../auth/session';

/**
 * El tutor deja (o no) al delegado y al subdelegado publicar exámenes y entregas de cualquier
 * asignatura del curso (P6). Es un único permiso: se guarda al marcar la casilla y se quita
 * igual de fácil.
 */
export function DelegatesPublishForm({
  courseId,
  allowed,
}: {
  courseId: string;
  /** Si el curso ya tiene el permiso. */
  allowed: boolean;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: (allow: boolean) => {
      const params = { params: { path: { id: courseId } } };
      return unwrap(
        allow
          ? api.PUT('/courses/{id}/delegates-publish', params)
          : api.DELETE('/courses/{id}/delegates-publish', params),
      );
    },
    // El permiso viaja con los cursos de la sesión.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION_KEY }),
  });

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>{t('courseAdmin.delegatesPublish.title')}</h2>
      <p>{t('courseAdmin.delegatesPublish.intro')}</p>
      {toggle.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, toggle.error)}
        </Notice>
      )}
      <label className="delegates-publish">
        <input
          type="checkbox"
          checked={allowed}
          disabled={toggle.isPending}
          onChange={(event) => {
            toggle.mutate(event.target.checked);
          }}
        />
        {t('courseAdmin.delegatesPublish.option')}
      </label>
    </section>
  );
}
