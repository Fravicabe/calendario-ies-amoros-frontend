import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { Notice } from './Notice';
import './components.css';

interface Props {
  /** Nombre de quien recibe la invitación. */
  name: string;
  invitation: { sent: boolean; expiresAt: string; link?: string | undefined };
}

/**
 * Resultado de una invitación. Si el correo no salió, muestra el enlace para hacérselo
 * llegar a la persona por otra vía, con un botón para copiarlo. El enlace es secreto.
 */
export function InvitationLink({ name, invitation }: Props) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [copied, setCopied] = useState(false);
  const expires = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(
    new Date(invitation.expiresAt),
  );

  if (invitation.sent && !invitation.link) {
    return (
      <Notice tone="success" live="polite">
        {t('invitation.sent', { name, date: expires })}
      </Notice>
    );
  }
  return (
    <Notice tone={invitation.sent ? 'info' : 'warning'} live="polite">
      <p>
        {invitation.sent
          ? t('invitation.linkOnly', { name, date: expires })
          : t('invitation.notSent', { name, date: expires })}
      </p>
      <div className="invitation-link">
        <label htmlFor={id} className="field__label">
          {t('invitation.linkLabel')}
        </label>
        <input
          id={id}
          className="field__input"
          readOnly
          value={invitation.link ?? ''}
          onFocus={(event) => {
            event.target.select();
          }}
        />
        <Button
          variant="secondary"
          onClick={() => {
            void navigator.clipboard.writeText(invitation.link ?? '').then(() => {
              setCopied(true);
            });
          }}
        >
          {t('invitation.copy')}
        </Button>
        {copied && <span role="status">{t('invitation.copied')}</span>}
      </div>
    </Notice>
  );
}
