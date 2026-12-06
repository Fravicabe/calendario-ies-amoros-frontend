import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { onSessionEnded } from '../api/client';
import { endSession } from '../features/auth/session';

/**
 * Si el backend responde 401 a una petición hecha con sesión (caducada o cerrada en otro
 * dispositivo), marca la sesión como caducada: RequireAuth lleva entonces a "Iniciar sesión"
 * con el aviso correspondiente y se borran de memoria los datos de la persona.
 */
export function SessionWatcher() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onSessionEnded(() => {
        endSession(queryClient, true);
      }),
    [queryClient],
  );
  return null;
}
