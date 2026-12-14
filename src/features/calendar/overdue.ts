import { useSession } from '../auth/session';
import type { Entry } from './api';
import { todayIso } from './dates';

/**
 * Entrega atrasada: su último día ya pasó y no está marcada como hecha. El día de la entrega
 * todavía no cuenta como atrasada.
 */
export function isOverdue(entry: Pick<Entry, 'type' | 'done' | 'endDate'>, today: string) {
  return entry.type === 'assignment' && !entry.done && entry.endDate < today;
}

/**
 * Solo para el alumnado: «hecha» es su marca de entregada. El profesorado no entrega, así que
 * nunca ve entregas atrasadas.
 */
export function useIsOverdue(): (entry: Entry) => boolean {
  const session = useSession();
  const student = session.data?.status === 'authenticated' && session.data.user.role === 'student';
  const today = todayIso();
  return (entry) => student && isOverdue(entry, today);
}
