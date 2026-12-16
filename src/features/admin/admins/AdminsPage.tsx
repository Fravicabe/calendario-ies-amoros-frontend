import { TWO_FACTOR_UI } from '../../settings/feature-flags';
import { ResetTwoFactor } from '../ResetTwoFactor';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { Button } from '../../../components/Button';
import '../../../components/components.css';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { InvitationLink } from '../../../components/InvitationLink';
import { Notice } from '../../../components/Notice';
import { endSession, useSession } from '../../auth/session';
import { adminKeys, useAdmins, type Teacher } from '../api';

type Admin = Teacher;

export interface AdminsPageState {
  /** Resultado de la invitación que se acaba de hacer, para mostrarlo al volver. */
  created?: { name: string; invitation: { sent: boolean; expiresAt: string; link?: string } };
}

/**
 * Cuentas de administración. Sirve para ceder el panel: se invita a otra persona y, cuando
 * ya ha entrado, se retira la cuenta propia. Nunca se puede retirar la última activa.
 */
export function AdminsPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.admins.title'));
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useSession();
  const myId = session.data?.status === 'authenticated' ? session.data.user.id : null;
  const created = (location.state as AdminsPageState | null)?.created;
  const admins = useAdmins();
  const [toRemove, setToRemove] = useState<Admin | null>(null);
  const [removed, setRemoved] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: (admin: Admin) =>
      unwrap(api.DELETE('/admins/{id}', { params: { path: { id: admin.id } } })),
    onSuccess: async (_data, admin) => {
      setToRemove(null);
      if (admin.id === myId) {
        // Retirar la cuenta propia cierra su sesión en el servidor.
        endSession(queryClient, false);
        await navigate('/entrar', { replace: true });
        return;
      }
      setRemoved(t('admin.admins.removed', { name: admin.name }));
      await queryClient.invalidateQueries({ queryKey: adminKeys.admins });
    },
    onError: () => {
      setToRemove(null);
    },
  });

  const removingSelf = toRemove !== null && toRemove.id === myId;
  let confirmText = t('admin.admins.confirmRemoveActive');
  if (removingSelf) confirmText = t('admin.admins.confirmRemoveSelf');
  else if (toRemove?.status === 'invited') confirmText = t('admin.admins.confirmRemoveInvited');

  return (
    <>
      <h1>{t('admin.admins.title')}</h1>
      <p>{t('admin.admins.intro')}</p>
      {created && !removed && (
        <InvitationLink name={created.name} invitation={created.invitation} />
      )}
      {removed && (
        <Notice tone="success" live="polite">
          {removed}
        </Notice>
      )}
      {remove.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, remove.error)}
        </Notice>
      )}
      <div className="admin-actions">
        <Link className="btn btn--primary" to="/admin/administracion/nueva">
          {t('admin.admins.add')}
        </Link>
      </div>
      {admins.isPending && <p role="status">{t('common.loading')}</p>}
      {admins.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, admins.error)}
        </Notice>
      )}
      {admins.isSuccess && (
        <ul className="course-list" aria-label={t('admin.admins.title')}>
          {admins.data.map((admin) => (
            <AdminItem
              key={admin.id}
              admin={admin}
              isMe={admin.id === myId}
              onRemove={() => {
                remove.reset();
                setRemoved(null);
                setToRemove(admin);
              }}
            />
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={toRemove !== null}
        destructive
        title={
          removingSelf
            ? t('admin.admins.confirmRemoveSelfTitle')
            : t('admin.admins.confirmRemove', { name: toRemove?.name ?? '' })
        }
        confirmLabel={t('admin.admins.confirmRemoveButton')}
        busy={remove.isPending}
        onCancel={() => {
          setToRemove(null);
        }}
        onConfirm={() => {
          if (toRemove) remove.mutate(toRemove);
        }}
      >
        <p>{confirmText}</p>
      </ConfirmDialog>
    </>
  );
}

function AdminItem({
  admin,
  isMe,
  onRemove,
}: {
  admin: Admin;
  isMe: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const resend = useMutation({
    mutationFn: (deliver: 'email' | 'link') =>
      unwrap(
        api.POST('/invitations/{id}/resend', {
          params: { path: { id: admin.id } },
          body: { deliver },
        }),
      ),
  });
  return (
    <li className="course-list__item">
      <h2 className="course-list__name">
        {admin.name}
        {isMe && ` ${t('admin.admins.you')}`}
      </h2>
      <p className="course-list__meta">{admin.email}</p>
      <p className="course-list__meta">{t(`admin.teachers.status.${admin.status}`)}</p>
      <div className="admin-actions">
        {admin.status === 'invited' && !resend.isSuccess && (
          <Button
            variant="secondary"
            busy={resend.isPending}
            onClick={() => {
              resend.mutate('email');
            }}
          >
            {t('admin.teachers.resend')}{' '}
            <span className="visually-hidden">
              {t('admin.teachers.resendFor', { name: admin.name })}
            </span>
          </Button>
        )}
        {admin.status === 'invited' && !resend.data?.link && (
          <Button
            variant="secondary"
            busy={resend.isPending}
            onClick={() => {
              resend.mutate('link');
            }}
          >
            {t('invitation.getLink')}{' '}
            <span className="visually-hidden">
              {t('admin.teachers.resendFor', { name: admin.name })}
            </span>
          </Button>
        )}
        {TWO_FACTOR_UI && admin.status === 'active' && !isMe && (
          <ResetTwoFactor id={admin.id} name={admin.name} />
        )}
        <Button variant="secondary" onClick={onRemove}>
          {isMe ? t('admin.admins.removeSelf') : t('admin.admins.remove')}
          {!isMe && (
            <>
              {' '}
              <span className="visually-hidden">{admin.name}</span>
            </>
          )}
        </Button>
      </div>
      {resend.isSuccess && <InvitationLink name={admin.name} invitation={resend.data} />}
      {resend.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, resend.error)}
        </Notice>
      )}
    </li>
  );
}
