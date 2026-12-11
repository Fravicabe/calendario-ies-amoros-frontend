import { useId, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { useHandover, useItemQueue, useLoans, useReturnLoan, type LegacyItem } from './api';
import { addDays, todayIso } from '../calendar/dates';
import { formatDate, formatDay } from './dates';

/** Un préstamo dura como mucho un año (igual que el backend). */
const MAX_LOAN_DAYS = 366;

/**
 * L4: la cola de espera de un objeto y su entrega. Se propone la primera petición; elegir
 * otra exige un motivo, que queda en el préstamo.
 */
export function HandoverForm({ item }: { item: LegacyItem }) {
  const { t, i18n } = useTranslation();
  const ids = { heading: useId(), due: useId(), dueHint: useId() };
  const queue = useItemQueue(item.id, true);
  const handover = useHandover(item.id);
  const [chosen, setChosen] = useState<string>();
  const [dueDate, setDueDate] = useState('');
  const today = todayIso();
  const [skipReason, setSkipReason] = useState('');
  const [error, setError] = useState<string>();

  const list = queue.data ?? [];
  const selected = chosen ?? list[0]?.id;
  const skipping = list.length > 0 && selected !== list[0]?.id;

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    const message = skipping && !skipReason.trim() ? t('legacy.handover.errors.skip') : undefined;
    setError(message);
    if (message) return;
    handover.mutate({
      requestId: selected,
      ...(item.kind === 'loan' && dueDate ? { dueDate } : {}),
      ...(skipping ? { skipReason: skipReason.trim() } : {}),
    });
  };

  return (
    <form noValidate className="legacy-form" aria-labelledby={ids.heading} onSubmit={onSubmit}>
      <h3 id={ids.heading}>{t('legacy.handover.title')}</h3>
      {queue.isPending && <p role="status">{t('common.loading')}</p>}
      {queue.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, queue.error)}
        </Notice>
      )}
      {queue.isSuccess && list.length === 0 && <p>{t('legacy.handover.empty')}</p>}
      {list.length > 0 && (
        <>
          <fieldset className="legacy-choices">
            <legend>{t('legacy.handover.queue')}</legend>
            <p className="field__hint">{t('legacy.handover.queueHint')}</p>
            {list.map((request, index) => (
              <label key={request.id} className="legacy-choice">
                <input
                  type="radio"
                  name="legacy-request"
                  value={request.id}
                  checked={selected === request.id}
                  onChange={() => {
                    setChosen(request.id);
                  }}
                />
                <span>
                  {t('legacy.handover.entry', {
                    position: index + 1,
                    name: request.student?.name ?? '',
                  })}
                  <span className="legacy-choice__hint">
                    {t('legacy.handover.entryHint', {
                      count: request.activeLoans ?? 0,
                      date: formatDate(request.createdAt, i18n.language),
                    })}
                  </span>
                  <span className="legacy-choice__hint">{request.reason}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {skipping && (
            <TextField
              label={t('legacy.handover.skipReason')}
              hint={t('legacy.handover.skipHint')}
              required
              maxLength={300}
              value={skipReason}
              error={error}
              onChange={(event) => {
                setSkipReason(event.target.value);
              }}
            />
          )}
          {item.kind === 'loan' && (
            <div className="field">
              <label htmlFor={ids.due} className="field__label">
                {t('legacy.handover.dueDate')}
              </label>
              <p id={ids.dueHint} className="field__hint">
                {t('legacy.handover.dueHint')}
              </p>
              <input
                id={ids.due}
                type="date"
                className="field__input"
                aria-describedby={ids.dueHint}
                min={today}
                max={addDays(today, MAX_LOAN_DAYS)}
                value={dueDate}
                onChange={(event) => {
                  setDueDate(event.target.value);
                }}
              />
            </div>
          )}
          {handover.isError && (
            <Notice tone="error" live="assertive">
              {errorMessage(t, handover.error)}
            </Notice>
          )}
          {handover.isSuccess && (
            <Notice tone="success" live="polite">
              {handover.data.dueDate
                ? t('legacy.handover.lent', {
                    date: formatDay(handover.data.dueDate, i18n.language),
                  })
                : t('legacy.handover.given')}
            </Notice>
          )}
          <div className="legacy-actions">
            <Button type="submit" busy={handover.isPending}>
              {t(
                item.kind === 'loan' ? 'legacy.handover.submitLoan' : 'legacy.handover.submitGift',
              )}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}

/** L4: recoger un préstamo. Bien: vuelve al catálogo. Deteriorado: se retira. */
export function ReturnForm({ item }: { item: LegacyItem }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const loans = useLoans('active');
  const giveBack = useReturnLoan();
  const [condition, setCondition] = useState<'ok' | 'damaged'>('ok');
  const [note, setNote] = useState('');
  const loan = loans.data?.find((l) => l.item.id === item.id);

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!loan) return;
    giveBack.mutate({
      loanId: loan.id,
      condition,
      ...(note.trim() ? { note: note.trim() } : {}),
    });
  };

  return (
    <form noValidate className="legacy-form" aria-labelledby={headingId} onSubmit={onSubmit}>
      <h3 id={headingId}>{t('legacy.return.title')}</h3>
      {loans.isPending && <p role="status">{t('common.loading')}</p>}
      {loans.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, loans.error)}
        </Notice>
      )}
      {loans.isSuccess && !loan && <p>{t('legacy.return.notFound')}</p>}
      {loan && (
        <>
          <p>
            {t('legacy.return.lentTo', {
              name: loan.student?.name ?? '',
              date: loan.dueDate ? formatDay(loan.dueDate, i18n.language) : '',
            })}{' '}
            {loan.student && (
              <Link to={`/legado/alumnado/${loan.student.id}`}>{t('legacy.return.history')}</Link>
            )}
          </p>
          {loan.overdue && <Notice tone="warning">{t('legacy.return.overdue')}</Notice>}
          <fieldset className="legacy-choices">
            <legend>{t('legacy.return.condition')}</legend>
            {(['ok', 'damaged'] as const).map((value) => (
              <label key={value} className="legacy-choice">
                <input
                  type="radio"
                  name="legacy-return"
                  value={value}
                  checked={condition === value}
                  onChange={() => {
                    setCondition(value);
                  }}
                />
                <span>
                  {t(`legacy.return.conditions.${value}`)}
                  <span className="legacy-choice__hint">
                    {t(`legacy.return.conditionHints.${value}`)}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          <TextField
            label={t('legacy.return.note')}
            maxLength={300}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
            }}
          />
          {giveBack.isError && (
            <Notice tone="error" live="assertive">
              {errorMessage(t, giveBack.error)}
            </Notice>
          )}
          <div className="legacy-actions">
            <Button type="submit" busy={giveBack.isPending}>
              {t('legacy.return.submit')}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
