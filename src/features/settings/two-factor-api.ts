import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../../api/client';

const KEY = ['auth', '2fa'] as const;

/** ¿Tiene activada la verificación en dos pasos? Y cuántos códigos de recuperación quedan. */
export function useTwoFactorStatus(enabled = true) {
  return useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET('/auth/2fa')), enabled });
}

export function useStartTwoFactor() {
  return useMutation({
    mutationFn: (password: string) => unwrap(api.POST('/auth/2fa/setup', { body: { password } })),
  });
}

export function useEnableTwoFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => unwrap(api.POST('/auth/2fa/enable', { body: { code } })),
    onSuccess: ({ recoveryCodes }) => {
      queryClient.setQueryData(KEY, { enabled: true, recoveryCodesLeft: recoveryCodes.length });
    },
  });
}

export function useDisableTwoFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { password: string; code: string }) =>
      unwrap(api.POST('/auth/2fa/disable', { body })),
    onSuccess: () => {
      queryClient.setQueryData(KEY, { enabled: false, recoveryCodesLeft: 0 });
    },
  });
}
