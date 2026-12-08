import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Notice } from '../../components/Notice';
import { useSession } from '../auth/session';
import { useLegacyMe, useLegacySummary } from './api';

/**
 * Avisos de Legado en el calendario del alumnado: lo que hay disponible para su curso (L5) y,
 * sin correo, el recordatorio de devolver lo prestado (RF-L05).
 */
export function LegacyHints({ courseId }: { courseId: string | undefined }) {
  const { t } = useTranslation();
  const session = useSession();
  const auth = session.data?.status === 'authenticated' ? session.data : null;
  const isStudent = auth?.user.role === 'student';
  // Sin curso elegido, el único curso de la persona (lo normal en el alumnado).
  const course = courseId ?? (auth?.courses.length === 1 ? auth.courses[0]?.id : undefined);
  const me = useLegacyMe(isStudent);
  const summary = useLegacySummary(isStudent ? course : undefined);

  if (!isStudent) return null;
  const available = summary.data ?? [];
  const remind = me.data?.remindReturns === true;
  if (!remind && available.length === 0) return null;

  return (
    <div className="legacy-hints">
      {remind && (
        <Notice tone="warning" title={t('legacy.hints.returnTitle')}>
          <p>
            {t(me.data?.overdue ? 'legacy.hints.overdue' : 'legacy.hints.returnSoon')}{' '}
            <Link to="/legado/mis-cosas">{t('legacy.hints.mine')}</Link>
          </p>
        </Notice>
      )}
      {available.length > 0 && (
        <p className="legacy-hints__available">
          {t('legacy.hints.available', {
            list: available
              .map((entry) =>
                t('legacy.hints.entry', { count: entry.count, subject: entry.subjectName }),
              )
              .join(', '),
          })}{' '}
          <Link to={course ? `/legado?curso=${course}` : '/legado'}>{t('legacy.hints.see')}</Link>
        </p>
      )}
    </div>
  );
}
