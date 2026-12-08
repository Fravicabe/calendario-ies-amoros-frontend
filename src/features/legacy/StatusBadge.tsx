import { useTranslation } from 'react-i18next';
import type { LegacyStatus } from './api';

const TONE: Record<LegacyStatus, string> = {
  proposed: 'warning',
  available: 'success',
  lent: 'info',
  given: 'info',
  rejected: 'muted',
  retired: 'muted',
  withdrawn: 'muted',
};

/** Estado del objeto en texto (el color solo acompaña). */
export function StatusBadge({ status }: { status: LegacyStatus }) {
  const { t } = useTranslation();
  return (
    <p className={`legacy-status legacy-status--${TONE[status]}`}>
      {t(`legacy.statuses.${status}`)}
    </p>
  );
}
