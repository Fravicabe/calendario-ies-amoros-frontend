import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { useCancelRequest, useLegacyMe, useRequestItem, type LegacyItem } from './api';

/** L3: el alumnado pide un objeto disponible, ve su puesto en la cola y puede cancelar. */
export function RequestPanel({ item }: { item: LegacyItem }) {
  const { t } = useTranslation();
  const me = useLegacyMe();
  const request = useRequestItem(item.id);
  const cancel = useCancelRequest();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  if (me.isPending) return <p role="status">{t('common.loading')}</p>;
  if (me.isError) {
    return (
      <Notice tone="error" live="assertive">
        {errorMessage(t, me.error)}
      </Notice>
    );
  }
  const mine = me.data.requests.find((r) => r.item.id === item.id && r.status === 'pending');
  const blocked = me.data.overdue
    ? t('legacy.request.blocked.overdue')
    : me.data.pendingRequests >= me.data.maxPendingRequests
      ? t('legacy.request.blocked.requests', { max: me.data.maxPendingRequests })
      : item.kind === 'loan' && me.data.activeLoans >= me.data.maxActiveLoans
        ? t('legacy.request.blocked.loans', { max: me.data.maxActiveLoans })
        : null;

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = reason.trim() ? undefined : t('legacy.request.errors.reason');
    setError(message);
    if (!message) {
      request.mutate(reason.trim(), {
        onSuccess: () => {
          setReason('');
        },
      });
    }
  };

  return (
    <section aria-labelledby="legacy-request" className="legacy-manage">
      <h2 id="legacy-request">{t('legacy.request.title')}</h2>
      {mine ? (
        <>
          <Notice tone="success" live="polite">
            <p>{t('legacy.request.done')}</p>
            {mine.position !== null && (
              <p>{t('legacy.request.position', { position: mine.position })}</p>
            )}
          </Notice>
          <div className="legacy-actions">
            <Button
              variant="secondary"
              busy={cancel.isPending}
              onClick={() => {
                cancel.mutate(mine.id);
              }}
            >
              {t('legacy.request.cancel')}
            </Button>
          </div>
        </>
      ) : blocked ? (
        <Notice tone="warning">{blocked}</Notice>
      ) : (
        <form noValidate className="legacy-form" onSubmit={onSubmit}>
          <p className="field__hint">
            {t(item.kind === 'loan' ? 'legacy.request.loanHint' : 'legacy.request.giftHint')}
          </p>
          <TextField
            label={t('legacy.request.reason')}
            hint={t('legacy.request.reasonHint')}
            required
            maxLength={300}
            value={reason}
            error={error}
            onChange={(event) => {
              setReason(event.target.value);
            }}
          />
          <div className="legacy-actions">
            <Button type="submit" busy={request.isPending}>
              {t('legacy.request.submit')}
            </Button>
          </div>
        </form>
      )}
      {(request.isError || cancel.isError) && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, request.error ?? cancel.error)}
        </Notice>
      )}
    </section>
  );
}
