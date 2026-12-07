import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Notice } from '../../components/Notice';
import { useCreateIcalLink, useIcalStatus, useRevokeIcalLink, webcalUrl } from './ical-api';

type Confirm = 'renew' | 'revoke' | null;

/**
 * «Añadir a mi calendario» (T029): enlace iCal para suscribirse desde Google Calendar,
 * Outlook o el móvil. El backend solo guarda un hash, así que la URL se ve una vez.
 */
export function IcalSection() {
  const { t } = useTranslation();
  const inputId = useId();
  const status = useIcalStatus();
  const create = useCreateIcalLink();
  const revoke = useRevokeIcalLink();
  const [url, setUrl] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [message, setMessage] = useState('');

  const makeLink = () => {
    setMessage('');
    create.mutate(undefined, {
      onSuccess: (link) => {
        setUrl(link.url);
        setConfirm(null);
      },
    });
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setMessage(t('settings.ical.copied'));
    } catch {
      // Sin permiso para el portapapeles: se selecciona para copiarlo a mano.
      const input = document.getElementById(inputId);
      if (input instanceof HTMLInputElement) input.select();
      setMessage(t('settings.ical.copyManually'));
    }
  };

  const active = status.data?.active === true;

  return (
    <section className="settings-section" aria-labelledby={`${inputId}-title`}>
      <h2 id={`${inputId}-title`}>{t('settings.ical.title')}</h2>
      <p>{t('settings.ical.intro')}</p>
      <p className="settings-ical__privacy">{t('settings.ical.privacy')}</p>

      {status.isPending && <p role="status">{t('common.loading')}</p>}
      {status.isError && <Notice tone="error">{errorMessage(t, status.error)}</Notice>}

      {url ? (
        <div className="settings-ical__link">
          <label htmlFor={inputId} className="field__label">
            {t('settings.ical.linkLabel')}
          </label>
          <input
            id={inputId}
            className="field__input"
            readOnly
            value={url}
            aria-describedby={`${inputId}-hint`}
            onFocus={(event) => {
              event.target.select();
            }}
          />
          <p id={`${inputId}-hint`} className="field__hint">
            {t('settings.ical.onlyOnce')}
          </p>
          <div className="settings-ical__actions">
            <Button
              onClick={() => {
                void copy();
              }}
            >
              {t('settings.ical.copy')}
            </Button>
            <a className="btn btn--secondary" href={webcalUrl(url)}>
              {t('settings.ical.open')}
            </a>
          </div>
          <details className="settings-ical__help">
            <summary>{t('settings.ical.howTo')}</summary>
            <ul>
              <li>{t('settings.ical.google')}</li>
              <li>{t('settings.ical.apple')}</li>
              <li>{t('settings.ical.outlook')}</li>
            </ul>
          </details>
        </div>
      ) : (
        status.isSuccess &&
        (active ? (
          <p>{t('settings.ical.activeNoUrl')}</p>
        ) : (
          <Button busy={create.isPending} onClick={makeLink}>
            {t('settings.ical.create')}
          </Button>
        ))
      )}

      {active && (
        <div className="settings-ical__actions">
          <Button
            variant="secondary"
            onClick={() => {
              setConfirm('renew');
            }}
          >
            {t('settings.ical.renew')}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirm('revoke');
            }}
          >
            {t('settings.ical.revoke')}
          </Button>
        </div>
      )}

      <p role="status" className="settings-ical__status">
        {message}
      </p>
      {(create.isError || revoke.isError) && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, create.error ?? revoke.error)}
        </Notice>
      )}

      <ConfirmDialog
        open={confirm === 'renew'}
        title={t('settings.ical.renewTitle')}
        confirmLabel={t('settings.ical.renewConfirm')}
        busy={create.isPending}
        onCancel={() => {
          setConfirm(null);
        }}
        onConfirm={makeLink}
      >
        <p>{t('settings.ical.renewBody')}</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'revoke'}
        title={t('settings.ical.revokeTitle')}
        confirmLabel={t('settings.ical.revokeConfirm')}
        destructive
        busy={revoke.isPending}
        onCancel={() => {
          setConfirm(null);
        }}
        onConfirm={() => {
          revoke.mutate(undefined, {
            onSuccess: () => {
              setUrl(null);
              setConfirm(null);
              setMessage(t('settings.ical.revoked'));
            },
          });
        }}
      >
        <p>{t('settings.ical.revokeBody')}</p>
      </ConfirmDialog>
    </section>
  );
}
