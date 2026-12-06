import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api, ApiError, unwrap, type MyCourse, type User } from '../../api/client';

export type Role = User['role'];

/**
 * Usa el panel del centro: la administración o un profesor con jefatura de estudios (P9).
 * Solo decide qué se enseña; el backend comprueba el permiso en cada petición.
 */
export const canManage = (user: Pick<User, 'role' | 'headOfStudies'>) =>
  user.role === 'admin' || user.headOfStudies;

export type SessionState =
  | { status: 'authenticated'; user: User; courses: MyCourse[] }
  | { status: 'anonymous'; expired: boolean };

export const SESSION_KEY = ['session'] as const;

/** Pregunta al backend quién es la persona; sin sesión (401) devuelve "anónima". */
export async function fetchSession(): Promise<SessionState> {
  try {
    const me = await unwrap(api.GET('/auth/me'));
    return { status: 'authenticated', user: me.user, courses: me.courses };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return { status: 'anonymous', expired: false };
    }
    throw error;
  }
}

export function useSession() {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: fetchSession,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}

/** Marca la sesión como terminada sin volver a preguntar al backend. */
export function endSession(queryClient: QueryClient, expired: boolean): void {
  const next: SessionState = { status: 'anonymous', expired };
  queryClient.setQueryData(SESSION_KEY, next);
  // Los datos de la persona anterior no deben quedar en memoria.
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
}

/**
 * Tras iniciar sesión o activar la cuenta: guarda a la persona y pide al backend sus cursos
 * (la respuesta del login no los trae).
 */
export async function startSession(queryClient: QueryClient, user: User): Promise<void> {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
  const next: SessionState = { status: 'authenticated', user, courses: [] };
  queryClient.setQueryData(SESSION_KEY, next);
  await queryClient.invalidateQueries({ queryKey: SESSION_KEY });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/auth/logout')),
    onSettled: () => {
      endSession(queryClient, false);
    },
  });
}
