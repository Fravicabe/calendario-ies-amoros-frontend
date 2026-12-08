import { useId, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { PasswordField } from '../../components/PasswordField';
import { TextField } from '../../components/TextField';
import {
  useDisableTwoFactor,
  useEnableTwoFactor,
  useStartTwoFactor,
  useTwoFactorStatus,
} from './two-factor-api';

type Step =
  | { kind: 'idle' }
  | { kind: 'password' }
  | { kind: 'scan'; secret: string; uri: string }
  | { kind: 'codes'; codes: string[] }
  | { kind: 'disable' };

/** La clave en grupos de 4, más fácil de copiar a mano en la aplicación. */
const groups = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

/**
 * Verificación en dos pasos (TOTP) para el personal: además de la contraseña, un código de
 * 6 dígitos de una aplicación de autenticación del móvil. Sin correo.
 */
export function TwoFactorSection() {
  const { t } = useTranslation();
  const titleId = useId();
  const status = useTwoFactorStatus();
  const start = useStartTwoFactor();
  const enable = useEnableTwoFactor();
  const disable = useDisableTwoFactor();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');

  const reset = () => {
    setStep({ kind: 'idle' });
    setPassword('');
    setCode('');
    start.reset();
    enable.reset();
    disable.reset();
  };

  const onPassword = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    start.mutate(password, {
      onSuccess: ({ secret, otpauthUri }) => {
        setPassword('');
        setStep({ kind: 'scan', secret, uri: otpauthUri });
      },
    });
  };

  const onEnable = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    enable.mutate(code.trim(), {
      onSuccess: ({ recoveryCodes }) => {
        setCode('');
        setStep({ kind: 'codes', codes: recoveryCodes });
      },
    });
  };

  const onDisable = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    disable.mutate(
      { password, code: code.trim() },
      {
        onSuccess: () => {
          reset();
          setMessage(t('settings.twoFactor.disabled'));
        },
      },
    );
  };

  const copyCodes = async (codes: string[]) => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setMessage(t('settings.twoFactor.codesCopied'));
    } catch {
      setMessage(t('settings.twoFactor.copyManually'));
    }
  };

  const error = start.error ?? enable.error ?? disable.error;
  const enabled = status.data?.enabled === true;

  return (
    <section className="settings-section" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('settings.twoFactor.title')}</h2>
      <p>{t('settings.twoFactor.intro')}</p>
      {status.isPending && <p role="status">{t('common.loading')}</p>}
      {status.isError && <Notice tone="error">{errorMessage(t, status.error)}</Notice>}

      {step.kind === 'idle' && status.isSuccess && (
        <>
          {enabled ? (
            <>
              <p>
                <strong>{t('settings.twoFactor.on')}</strong>{' '}
                {t('settings.twoFactor.codesLeft', { count: status.data.recoveryCodesLeft })}
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setMessage('');
                  setStep({ kind: 'disable' });
                }}
              >
                {t('settings.twoFactor.disable')}
              </Button>
            </>
          ) : (
            <>
              <p>{t('settings.twoFactor.off')}</p>
              <Button
                onClick={() => {
                  setMessage('');
                  setStep({ kind: 'password' });
                }}
              >
                {t('settings.twoFactor.enable')}
              </Button>
            </>
          )}
        </>
      )}

      {step.kind === 'password' && (
        <form noValidate onSubmit={onPassword} className="settings-2fa__form">
          <PasswordField
            label={t('auth.fields.currentPassword')}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
          <div className="settings-ical__actions">
            <Button type="submit" busy={start.isPending}>
              {t('settings.twoFactor.continue')}
            </Button>
            <Button variant="secondary" onClick={reset}>
              {t('common.cancel')}
            </Button>
          </div>
        </form>
      )}

      {step.kind === 'scan' && (
        <form noValidate onSubmit={onEnable} className="settings-2fa__form">
          <ol className="settings-2fa__steps">
            <li>{t('settings.twoFactor.step1')}</li>
            <li>
              {t('settings.twoFactor.step2')}{' '}
              <a href={step.uri}>{t('settings.twoFactor.openApp')}</a>
              <p className="settings-2fa__key">
                {t('settings.twoFactor.key')} <code>{groups(step.secret)}</code>
              </p>
            </li>
            <li>{t('settings.twoFactor.step3')}</li>
          </ol>
          <TextField
            label={t('settings.twoFactor.code')}
            hint={t('settings.twoFactor.codeHint')}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
          <div className="settings-ical__actions">
            <Button type="submit" busy={enable.isPending}>
              {t('settings.twoFactor.confirm')}
            </Button>
            <Button variant="secondary" onClick={reset}>
              {t('common.cancel')}
            </Button>
          </div>
        </form>
      )}

      {step.kind === 'codes' && (
        <div className="settings-2fa__codes">
          <Notice tone="success" live="polite">
            {t('settings.twoFactor.enabled')}
          </Notice>
          <p>{t('settings.twoFactor.codesIntro')}</p>
          <ul aria-label={t('settings.twoFactor.codesLabel')}>
            {step.codes.map((c) => (
              <li key={c}>
                <code>{c}</code>
              </li>
            ))}
          </ul>
          <div className="settings-ical__actions">
            <Button
              variant="secondary"
              onClick={() => {
                void copyCodes(step.codes);
              }}
            >
              {t('settings.twoFactor.copyCodes')}
            </Button>
            <Button onClick={reset}>{t('settings.twoFactor.done')}</Button>
          </div>
        </div>
      )}

      {step.kind === 'disable' && (
        <form noValidate onSubmit={onDisable} className="settings-2fa__form">
          <PasswordField
            label={t('auth.fields.currentPassword')}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
          <TextField
            label={t('settings.twoFactor.codeOrRecovery')}
            autoComplete="one-time-code"
            required
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
          <div className="settings-ical__actions">
            <Button type="submit" variant="danger" busy={disable.isPending}>
              {t('settings.twoFactor.disable')}
            </Button>
            <Button variant="secondary" onClick={reset}>
              {t('common.cancel')}
            </Button>
          </div>
        </form>
      )}

      <p role="status" className="settings-ical__status">
        {message}
      </p>
      {error && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, error)}
        </Notice>
      )}
    </section>
  );
}
