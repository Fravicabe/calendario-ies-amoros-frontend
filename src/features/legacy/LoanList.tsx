import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { LegacyLoan, LegacyRequest } from './api';
import { formatDate, formatDay } from './dates';

/** Préstamos y entregas en una lista: objeto, (alumno), fechas y estado en texto. */
export function LoanList({
  loans,
  label,
  showStudent = false,
}: {
  loans: readonly LegacyLoan[];
  label: string;
  showStudent?: boolean;
}) {
  const { t, i18n } = useTranslation();
  return (
    <ul className="legacy-rows" aria-label={label}>
      {loans.map((loan) => (
        <li key={loan.id} className="legacy-row">
          <Link to={`/legado/${loan.item.id}`} className="legacy-row__title">
            {loan.item.name}
          </Link>
          {showStudent && loan.student && (
            <Link to={`/legado/alumnado/${loan.student.id}`}>{loan.student.name}</Link>
          )}
          <span className="legacy-row__meta">
            {loan.kind === 'gift'
              ? t('legacy.loans.given', { date: formatDate(loan.handedAt, i18n.language) })
              : loan.returnedAt
                ? t('legacy.loans.returned', { date: formatDate(loan.returnedAt, i18n.language) })
                : t('legacy.loans.due', {
                    date: loan.dueDate ? formatDay(loan.dueDate, i18n.language) : '',
                  })}
          </span>
          {loan.overdue && !loan.returnedAt && (
            <span className="legacy-status legacy-status--warning">
              {t('legacy.loans.overdue')}
            </span>
          )}
          {loan.returnCondition === 'damaged' && (
            <span className="legacy-row__meta">{t('legacy.loans.damaged')}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Peticiones: objeto, motivo, estado y puesto en la cola si sigue pendiente. */
export function RequestList({
  requests,
  label,
  renderAction,
}: {
  requests: readonly LegacyRequest[];
  label: string;
  renderAction?: (request: LegacyRequest) => ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <ul className="legacy-rows" aria-label={label}>
      {requests.map((request) => (
        <li key={request.id} className="legacy-row">
          <Link to={`/legado/${request.item.id}`} className="legacy-row__title">
            {request.item.name}
          </Link>
          <span className="legacy-row__meta">
            {request.status === 'pending' && request.position !== null
              ? t('legacy.request.position', { position: request.position })
              : t(`legacy.requestStatuses.${request.status}`)}
          </span>
          <span className="legacy-row__meta">{request.reason}</span>
          {renderAction?.(request)}
        </li>
      ))}
    </ul>
  );
}
