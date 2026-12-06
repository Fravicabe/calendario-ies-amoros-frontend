import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, unwrap, type Schemas } from '../../api/client';

export type Workload = Schemas['Workload'];
export type WorkloadDay = Workload['days'][number];
export type WorkloadWeek = Workload['weeks'][number];

/**
 * Carga de un curso por días y semanas (P3). La clave empieza por `workload`: al guardar o
 * borrar una entrada, el calendario la invalida.
 */
export function useWorkload(courseId: string | undefined, from: string, to: string) {
  return useQuery({
    enabled: courseId !== undefined,
    queryKey: ['workload', courseId, from, to] as const,
    queryFn: () =>
      unwrap(
        api.GET('/courses/{id}/workload', {
          params: { path: { id: courseId ?? '' }, query: { from, to } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}
