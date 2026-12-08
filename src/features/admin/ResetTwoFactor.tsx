import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Notice } from '../../components/Notice';

/**
 * Solo la administración: quita la verificación en dos pasos de una cuenta del personal que
 * ha perdido el móvil y sus códigos de recuperación. Si no la tenía, no cambia nada.
 */
export function ResetTwoFactor({ id, name }: { id: string; name: string }) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const reset = useMutation({
    mutationFn: () => unwrap(api.DELETE('/users/{id}/2fa', { params: { path: { id } } })),
    onSuccess: () => {
      setConfirming(false);
    },
  });
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          reset.reset();
          setConfirming(true);
        }}
      >
        {t('admin.twoFactor.reset')} <span className="visually-hidden">{name}</span>
      </Button>
      {reset.isSuccess && (
        <Notice tone="success" live="polite">
          {t('admin.twoFactor.done', { name })}
        </Notice>
      )}
      {reset.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, reset.error)}
        </Notice>
      )}
      <ConfirmDialog
        open={confirming}
        title={t('admin.twoFactor.confirmTitle', { name })}
        confirmLabel={t('admin.twoFactor.reset')}
        destructive
        busy={reset.isPending}
        onCancel={() => {
          setConfirming(false);
        }}
        onConfirm={() => {
          reset.mutate();
        }}
      >
        <p>{t('admin.twoFactor.confirmText', { name })}</p>
      </ConfirmDialog>
    </>
  );
}
