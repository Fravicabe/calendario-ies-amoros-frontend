import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import '../../../components/components.css';
import { InvitationLink } from '../../../components/InvitationLink';
import { Notice } from '../../../components/Notice';
import { useTeachers, type Teacher } from '../api';

export interface TeachersPageState {
  /** Resultado del alta que se acaba de hacer, para mostrarlo al volver a la lista. */
  created?: { name: string; invitation: { sent: boolean; expiresAt: string; link?: string } };
}

/** Profesorado del centro, su estado y el alta de profesores nuevos. */
export function TeachersPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.teachers.title'));
  const location = useLocation();
  const created = (location.state as TeachersPageState | null)?.created;
  const teachers = useTeachers();

  return (
    <>
      <h1>{t('admin.teachers.title')}</h1>
      {created && <InvitationLink name={created.name} invitation={created.invitation} />}
      <div className="admin-actions">
        <Link className="btn btn--primary" to="/admin/profesorado/nuevo">
          {t('admin.teachers.add')}
        </Link>
      </div>
      {teachers.isPending && <p role="status">{t('common.loading')}</p>}
      {teachers.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, teachers.error)}
        </Notice>
      )}
      {teachers.isSuccess && teachers.data.length === 0 && <p>{t('admin.teachers.empty')}</p>}
      {teachers.isSuccess && teachers.data.length > 0 && (
        <ul className="course-list" aria-label={t('admin.teachers.title')}>
          {teachers.data.map((teacher) => (
            <TeacherItem key={teacher.id} teacher={teacher} />
          ))}
        </ul>
      )}
    </>
  );
}

function TeacherItem({ teacher }: { teacher: Teacher }) {
  const { t } = useTranslation();
  const resend = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/invitations/{id}/resend', {
          params: { path: { id: teacher.id } },
          body: { deliver: 'email' },
        }),
      ),
  });
  return (
    <li className="course-list__item">
      <h2 className="course-list__name">{teacher.name}</h2>
      <p className="course-list__meta">{teacher.email}</p>
      <p className="course-list__meta">{t(`admin.teachers.status.${teacher.status}`)}</p>
      {teacher.status === 'invited' && !resend.isSuccess && (
        <Button
          variant="secondary"
          busy={resend.isPending}
          onClick={() => {
            resend.mutate();
          }}
        >
          {t('admin.teachers.resend')}{' '}
          <span className="visually-hidden">
            {t('admin.teachers.resendFor', { name: teacher.name })}
          </span>
        </Button>
      )}
      {resend.isSuccess && <InvitationLink name={teacher.name} invitation={resend.data} />}
      {resend.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, resend.error)}
        </Notice>
      )}
    </li>
  );
}
