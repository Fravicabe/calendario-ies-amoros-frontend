import { TWO_FACTOR_UI } from '../../settings/feature-flags';
import { ResetTwoFactor } from '../ResetTwoFactor';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import '../../../components/components.css';
import { FoldableList, type FoldGroup } from '../../../components/FoldableList';
import { InvitationLink } from '../../../components/InvitationLink';
import { Notice } from '../../../components/Notice';
import { useSession } from '../../auth/session';
import { adminKeys, useTeachers, type Teacher } from '../api';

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
  const session = useSession();
  // Solo la administración da o quita la jefatura de estudios (P9).
  const isAdmin = session.data?.status === 'authenticated' && session.data.user.role === 'admin';

  // Primero quien ya trabaja con la cuenta; las invitaciones pendientes y las cuentas
  // desactivadas quedan en sus propios bloques.
  const groups: FoldGroup<Teacher>[] = (['active', 'invited', 'disabled'] as const)
    .map((status) => ({
      id: status,
      title: t(`admin.teachers.groups.${status}`),
      items: (teachers.data ?? []).filter((teacher) => teacher.status === status),
    }))
    .filter((group) => group.items.length > 0);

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
        <FoldableList
          storageKey="teachers"
          searchLabel={t('admin.teachers.search')}
          listLabel={t('admin.teachers.title')}
          groups={groups}
          itemKey={(teacher) => teacher.id}
          searchText={(teacher) => `${teacher.name} ${teacher.email}`}
          renderItem={(teacher) => <TeacherItem teacher={teacher} canGrant={isAdmin} />}
        />
      )}
    </>
  );
}

function TeacherItem({ teacher, canGrant }: { teacher: Teacher; canGrant: boolean }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const headOfStudies = useMutation({
    mutationFn: (grant: boolean) => {
      const params = { params: { path: { id: teacher.id } } };
      return unwrap(
        grant
          ? api.PUT('/teachers/{id}/head-of-studies', params)
          : api.DELETE('/teachers/{id}/head-of-studies', params),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.teachers }),
  });
  // Responsables de Legado (spec 002): los nombra la administración o la jefatura.
  const legacyManager = useMutation({
    mutationFn: (grant: boolean) => {
      const params = { params: { path: { id: teacher.id } } };
      return unwrap(
        grant
          ? api.PUT('/teachers/{id}/legacy-manager', params)
          : api.DELETE('/teachers/{id}/legacy-manager', params),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.teachers }),
  });
  const resend = useMutation({
    mutationFn: (deliver: 'email' | 'link') =>
      unwrap(
        api.POST('/invitations/{id}/resend', {
          params: { path: { id: teacher.id } },
          body: { deliver },
        }),
      ),
  });
  return (
    <li className="course-list__item">
      <h3 className="course-list__name">{teacher.name}</h3>
      <p className="course-list__meta">{teacher.email}</p>
      <p className="course-list__meta">{t(`admin.teachers.status.${teacher.status}`)}</p>
      {teacher.headOfStudies && (
        <p className="course-list__meta">
          <strong>{t('admin.teachers.headOfStudies.badge')}</strong>
        </p>
      )}
      {canGrant && teacher.status !== 'disabled' && (
        <Button
          variant="secondary"
          busy={headOfStudies.isPending}
          onClick={() => {
            headOfStudies.mutate(!teacher.headOfStudies);
          }}
        >
          {t(
            teacher.headOfStudies
              ? 'admin.teachers.headOfStudies.revoke'
              : 'admin.teachers.headOfStudies.grant',
          )}{' '}
          <span className="visually-hidden">
            {t('admin.teachers.resendFor', { name: teacher.name })}
          </span>
        </Button>
      )}
      {teacher.legacyManager && (
        <p className="course-list__meta">
          <strong>{t('admin.teachers.legacyManager.badge')}</strong>
        </p>
      )}
      {teacher.status !== 'disabled' && (
        <Button
          variant="secondary"
          busy={legacyManager.isPending}
          onClick={() => {
            legacyManager.mutate(!teacher.legacyManager);
          }}
        >
          {t(
            teacher.legacyManager
              ? 'admin.teachers.legacyManager.revoke'
              : 'admin.teachers.legacyManager.grant',
          )}{' '}
          <span className="visually-hidden">
            {t('admin.teachers.resendFor', { name: teacher.name })}
          </span>
        </Button>
      )}
      {legacyManager.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, legacyManager.error)}
        </Notice>
      )}
      {TWO_FACTOR_UI && canGrant && teacher.status === 'active' && (
        <ResetTwoFactor id={teacher.id} name={teacher.name} />
      )}
      {headOfStudies.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, headOfStudies.error)}
        </Notice>
      )}
      {teacher.status === 'invited' && !resend.isSuccess && (
        <Button
          variant="secondary"
          busy={resend.isPending}
          onClick={() => {
            resend.mutate('email');
          }}
        >
          {t('admin.teachers.resend')}{' '}
          <span className="visually-hidden">
            {t('admin.teachers.resendFor', { name: teacher.name })}
          </span>
        </Button>
      )}
      {teacher.status === 'invited' && !resend.data?.link && (
        <Button
          variant="secondary"
          busy={resend.isPending}
          onClick={() => {
            resend.mutate('link');
          }}
        >
          {t('invitation.getLink')}{' '}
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
