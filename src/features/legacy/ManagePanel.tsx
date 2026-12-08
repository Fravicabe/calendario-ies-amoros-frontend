import { useId, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import {
  LEGACY_CONDITIONS,
  parseEuros,
  useApproveItem,
  useRejectItem,
  useRetireItem,
  useUpdateItem,
  type LegacyCondition,
  type LegacyItem,
} from './api';
import { HandoverForm, ReturnForm } from './LoanPanels';

const centsToText = (cents: number | null | undefined) =>
  typeof cents === 'number' ? (cents / 100).toFixed(2).replace('.', ',') : '';

/**
 * Lo que hace quien gestiona Legado con un objeto: recibirlo y aprobarlo (un solo paso, con
 * su ubicación), rechazarlo, retirarlo del catálogo o corregir sus datos.
 */
export function ManagePanel({ item }: { item: LegacyItem }) {
  const { t } = useTranslation();
  if (item.status === 'lent') {
    return (
      <section aria-labelledby="legacy-manage" className="legacy-manage">
        <h2 id="legacy-manage">{t('legacy.manage.title')}</h2>
        <ReturnForm item={item} />
      </section>
    );
  }
  if (item.status !== 'proposed' && item.status !== 'available') return null;
  return (
    <section aria-labelledby="legacy-manage" className="legacy-manage">
      <h2 id="legacy-manage">{t('legacy.manage.title')}</h2>
      {item.status === 'proposed' && (
        <>
          <ApproveForm item={item} />
          <ReasonForm item={item} kind="reject" />
        </>
      )}
      {item.status === 'available' && (
        <>
          <HandoverForm item={item} />
          <ReasonForm item={item} kind="retire" />
        </>
      )}
      <EditForm item={item} />
    </section>
  );
}

function ApproveForm({ item }: { item: LegacyItem }) {
  const { t } = useTranslation();
  const approve = useApproveItem(item.id);
  const headingId = useId();
  const [location, setLocation] = useState(item.location ?? '');
  const [value, setValue] = useState(centsToText(item.estimatedValueCents));
  const [errors, setErrors] = useState<{ location?: string; value?: string }>({});

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cents = value.trim() ? parseEuros(value) : undefined;
    const next = {
      ...(location.trim() ? {} : { location: t('legacy.manage.errors.location') }),
      ...(cents === null ? { value: t('legacy.manage.errors.value') } : {}),
    };
    setErrors(next);
    if (next.location || next.value) return;
    approve.mutate({
      location: location.trim(),
      ...(typeof cents === 'number' ? { estimatedValueCents: cents } : {}),
    });
  };

  return (
    <form noValidate className="legacy-form" aria-labelledby={headingId} onSubmit={onSubmit}>
      <h3 id={headingId}>{t('legacy.manage.approveTitle')}</h3>
      <p className="field__hint">{t('legacy.manage.approveHint')}</p>
      <TextField
        label={t('legacy.fields.location')}
        hint={t('legacy.manage.locationHint')}
        required
        maxLength={100}
        value={location}
        error={errors.location}
        onChange={(event) => {
          setLocation(event.target.value);
        }}
      />
      <TextField
        label={t('legacy.fields.valueEuros')}
        hint={t('legacy.manage.valueHint')}
        inputMode="decimal"
        maxLength={9}
        value={value}
        error={errors.value}
        onChange={(event) => {
          setValue(event.target.value);
        }}
      />
      {approve.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, approve.error)}
        </Notice>
      )}
      <div className="legacy-actions">
        <Button type="submit" busy={approve.isPending}>
          {t('legacy.manage.approve')}
        </Button>
      </div>
    </form>
  );
}

function ReasonForm({ item, kind }: { item: LegacyItem; kind: 'reject' | 'retire' }) {
  const { t } = useTranslation();
  const reject = useRejectItem(item.id);
  const retire = useRetireItem(item.id);
  const action = kind === 'reject' ? reject : retire;
  const headingId = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = reason.trim() ? undefined : t('legacy.manage.errors.reason');
    setError(message);
    if (!message) action.mutate(reason.trim());
  };

  return (
    <form noValidate className="legacy-form" aria-labelledby={headingId} onSubmit={onSubmit}>
      <h3 id={headingId}>{t(`legacy.manage.${kind}Title`)}</h3>
      <TextField
        label={t('legacy.manage.reason')}
        hint={t(`legacy.manage.${kind}Hint`)}
        required
        maxLength={300}
        value={reason}
        error={error}
        onChange={(event) => {
          setReason(event.target.value);
        }}
      />
      {action.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, action.error)}
        </Notice>
      )}
      <div className="legacy-actions">
        <Button type="submit" variant="danger" busy={action.isPending}>
          {t(`legacy.manage.${kind}`)}
        </Button>
      </div>
    </form>
  );
}

function EditForm({ item }: { item: LegacyItem }) {
  const { t } = useTranslation();
  const update = useUpdateItem(item.id);
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description);
  const [condition, setCondition] = useState<LegacyCondition>(item.condition);
  const [location, setLocation] = useState(item.location ?? '');
  const [value, setValue] = useState(centsToText(item.estimatedValueCents));
  const [errors, setErrors] = useState<{ name?: string; value?: string }>({});

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cents = value.trim() ? parseEuros(value) : undefined;
    const next = {
      ...(name.trim() ? {} : { name: t('legacy.propose.errors.name') }),
      ...(cents === null ? { value: t('legacy.manage.errors.value') } : {}),
    };
    setErrors(next);
    if (next.name || next.value) return;
    update.mutate({
      name: name.trim(),
      description: description.trim(),
      condition,
      ...(location.trim() ? { location: location.trim() } : {}),
      estimatedValueCents: typeof cents === 'number' ? cents : null,
    });
  };

  return (
    <details className="legacy-edit">
      <summary>{t('legacy.manage.editTitle')}</summary>
      <form noValidate className="legacy-form" onSubmit={onSubmit}>
        <TextField
          label={t('legacy.fields.name')}
          required
          maxLength={100}
          value={name}
          error={errors.name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <div className="field">
          <label htmlFor="legacy-edit-description" className="field__label">
            {t('legacy.fields.description')}
          </label>
          <textarea
            id="legacy-edit-description"
            className="field__input"
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="legacy-edit-condition" className="field__label">
            {t('legacy.fields.condition')}
          </label>
          <select
            id="legacy-edit-condition"
            className="field__input"
            value={condition}
            onChange={(event) => {
              const next = LEGACY_CONDITIONS.find((c) => c === event.target.value);
              if (next) setCondition(next);
            }}
          >
            {LEGACY_CONDITIONS.map((option) => (
              <option key={option} value={option}>
                {t(`legacy.conditions.${option}`)}
              </option>
            ))}
          </select>
        </div>
        <TextField
          label={t('legacy.fields.location')}
          maxLength={100}
          value={location}
          onChange={(event) => {
            setLocation(event.target.value);
          }}
        />
        <TextField
          label={t('legacy.fields.valueEuros')}
          hint={t('legacy.manage.valueHint')}
          inputMode="decimal"
          maxLength={9}
          value={value}
          error={errors.value}
          onChange={(event) => {
            setValue(event.target.value);
          }}
        />
        {update.isError && (
          <Notice tone="error" live="assertive">
            {errorMessage(t, update.error)}
          </Notice>
        )}
        {update.isSuccess && (
          <Notice tone="success" live="polite">
            {t('legacy.manage.saved')}
          </Notice>
        )}
        <div className="legacy-actions">
          <Button type="submit" variant="secondary" busy={update.isPending}>
            {t('legacy.manage.save')}
          </Button>
        </div>
      </form>
    </details>
  );
}
