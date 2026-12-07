import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../../api/client';

const ICAL_KEY = ['ical', 'status'] as const;

/** Si hay un enlace iCal activo. La URL no se puede volver a leer: solo se ve al crearla. */
export function useIcalStatus() {
  return useQuery({
    queryKey: ICAL_KEY,
    queryFn: () => unwrap(api.GET('/ical/token')),
  });
}

/** Crea el enlace, o uno nuevo que sustituye al anterior. */
export function useCreateIcalLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/ical/token')),
    onSuccess: () => {
      queryClient.setQueryData(ICAL_KEY, { active: true });
    },
  });
}

export function useRevokeIcalLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/ical/token')),
    onSuccess: () => {
      queryClient.setQueryData(ICAL_KEY, { active: false });
    },
  });
}

/** El mismo enlace con `webcal:`, que abre la app de calendario del dispositivo. */
export function webcalUrl(url: string): string {
  return url.replace(/^https?:/, 'webcal:');
}
