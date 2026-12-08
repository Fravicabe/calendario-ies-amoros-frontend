import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, unwrap, type Schemas } from '../../api/client';

export type LegacyItem = Schemas['LegacyItem'];
export type LegacyStatus = LegacyItem['status'];
export type LegacyKind = LegacyItem['kind'];
export type LegacyCondition = LegacyItem['condition'];
export type NewLegacyItem = Schemas['CreateLegacyItemRequest'];
export type RegisteredLegacyItem = Schemas['RegisterLegacyItemRequest'];
export type LegacyItemChanges = Schemas['UpdateLegacyItemRequest'];
export type LegacyRequest = Schemas['LegacyRequest'];
export type LegacyLoan = Schemas['LegacyLoan'];
export type LegacyMe = Schemas['LegacyMe'];

export const LEGACY_KINDS = ['loan', 'gift'] as const satisfies readonly LegacyKind[];
export const LEGACY_CONDITIONS = [
  'new',
  'good',
  'used',
  'worn',
] as const satisfies readonly LegacyCondition[];
export const LEGACY_STATUSES = [
  'proposed',
  'available',
  'lent',
  'given',
  'rejected',
  'retired',
  'withdrawn',
] as const satisfies readonly LegacyStatus[];
export const MAX_PHOTOS = 3;

export interface CatalogFilters {
  q?: string;
  courseId?: string;
  status?: LegacyStatus;
  mine?: boolean;
}

export const legacyKeys = {
  all: ['legacy'] as const,
  items: (filters: CatalogFilters) => ['legacy', 'items', filters] as const,
  item: (id: string) => ['legacy', 'item', id] as const,
  me: ['legacy', 'me'] as const,
  queue: (id: string) => ['legacy', 'queue', id] as const,
  loans: (status: 'active' | 'overdue') => ['legacy', 'loans', status] as const,
  history: (id: string) => ['legacy', 'history', id] as const,
  summary: (courseId: string) => ['legacy', 'summary', courseId] as const,
  stats: ['legacy', 'stats'] as const,
  ranking: ['legacy', 'ranking'] as const,
  registerCourses: ['legacy', 'register', 'courses'] as const,
  registerStudents: (courseId: string) => ['legacy', 'register', 'students', courseId] as const,
};

/** Dirección de una foto: la sirve el backend en el mismo origen, con la cookie de sesión. */
export const photoUrl = (photoId: string) => `/api/v1/legacy/photos/${photoId}`;

/** Catálogo por páginas: el alumnado solo recibe lo disponible (o lo suyo con `mine`). */
export function useLegacyItems(filters: CatalogFilters) {
  return useInfiniteQuery({
    queryKey: legacyKeys.items(filters),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/legacy/items', {
          params: {
            query: {
              limit: 100,
              ...(pageParam ? { cursor: pageParam } : {}),
              ...(filters.q ? { q: filters.q } : {}),
              ...(filters.courseId ? { courseId: filters.courseId } : {}),
              ...(filters.status ? { status: filters.status } : {}),
              ...(filters.mine ? { mine: 'true' as const } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

/**
 * Todos los objetos con esos filtros, pidiendo las páginas que falten una tras otra: las
 * listas por curso necesitan tenerlos todos para agruparlos.
 */
export function useAllLegacyItems(filters: CatalogFilters) {
  const query = useLegacyItems(filters);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    /** Ya están todas las páginas. */
    complete: query.isSuccess && !hasNextPage,
  };
}

export function useLegacyItem(id: string) {
  return useQuery({
    queryKey: legacyKeys.item(id),
    queryFn: () => unwrap(api.GET('/legacy/items/{id}', { params: { path: { id } } })),
  });
}

/**
 * Tras cualquier cambio: el objeto queda al día y todo lo demás de Legado (listas, cola,
 * préstamos, «Mis cosas») se vuelve a pedir.
 */
function remember(queryClient: QueryClient, item?: LegacyItem) {
  if (item) queryClient.setQueryData(legacyKeys.item(item.id), item);
  return queryClient.invalidateQueries({
    queryKey: legacyKeys.all,
    predicate: (query) => !item || query.queryKey.join('/') !== legacyKeys.item(item.id).join('/'),
  });
}

export function useProposeItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: NewLegacyItem) => unwrap(api.POST('/legacy/items', { body })),
    onSuccess: (item) => remember(queryClient, item),
  });
}

/** Quien gestiona registra un objeto que ya tiene: queda disponible al momento. */
export function useRegisterItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisteredLegacyItem) =>
      unwrap(api.POST('/legacy/items/register', { body })),
    onSuccess: (item) => remember(queryClient, item),
  });
}

/** Cursos (con sus asignaturas) en los que puedo registrar objetos. */
export function useRegisterCourses(enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: legacyKeys.registerCourses,
    queryFn: async () => (await unwrap(api.GET('/legacy/register/courses'))).items,
    staleTime: 5 * 60_000,
  });
}

/** Alumnado de un curso, para elegir donante. */
export function useRegisterStudents(courseId: string) {
  return useQuery({
    enabled: courseId !== '',
    queryKey: legacyKeys.registerStudents(courseId),
    queryFn: async () =>
      (
        await unwrap(
          api.GET('/legacy/register/courses/{id}/students', {
            params: { path: { id: courseId } },
          }),
        )
      ).items,
  });
}

/** Sube una foto tal cual (ya reducida en el navegador). */
export function uploadPhoto(itemId: string, photo: Blob) {
  return unwrap(
    api.PUT('/legacy/items/{id}/photos', {
      params: { path: { id: itemId } },
      // El cuerpo es la imagen, no JSON: se envía sin convertir.
      body: photo as unknown as string,
      bodySerializer: (body: unknown) => body as Blob,
      headers: { 'Content-Type': photo.type },
    }),
  );
}

export function useUploadPhoto(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (photo: Blob) => uploadPhoto(itemId, photo),
    onSuccess: (item) => remember(queryClient, item),
  });
}

export function useDeletePhoto(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (photoId: string) =>
      unwrap(
        api.DELETE('/legacy/items/{id}/photos/{photoId}', {
          params: { path: { id: itemId, photoId } },
        }),
      ),
    onSuccess: (item) => remember(queryClient, item),
  });
}

export function useUpdateItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LegacyItemChanges) =>
      unwrap(api.PATCH('/legacy/items/{id}', { params: { path: { id: itemId } }, body })),
    onSuccess: (item) => remember(queryClient, item),
  });
}

export function useApproveItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas['ApproveLegacyItemRequest']) =>
      unwrap(api.POST('/legacy/items/{id}/approve', { params: { path: { id: itemId } }, body })),
    onSuccess: (item) => remember(queryClient, item),
  });
}

export function useRejectItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      unwrap(
        api.POST('/legacy/items/{id}/reject', {
          params: { path: { id: itemId } },
          body: { reason },
        }),
      ),
    onSuccess: (item) => remember(queryClient, item),
  });
}

export function useRetireItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      unwrap(
        api.POST('/legacy/items/{id}/retire', {
          params: { path: { id: itemId } },
          body: { reason },
        }),
      ),
    onSuccess: (item) => remember(queryClient, item),
  });
}

export function useWithdrawItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(api.POST('/legacy/items/{id}/withdraw', { params: { path: { id: itemId } } })),
    onSuccess: (item) => remember(queryClient, item),
  });
}

// --- Pedir, entregar y recoger (L3, L4) ---

/** Lo mío: propuestas, peticiones con su puesto en la cola, préstamos y límites. */
export function useLegacyMe(enabled = true) {
  return useQuery({
    queryKey: legacyKeys.me,
    queryFn: () => unwrap(api.GET('/legacy/me')),
    enabled,
  });
}

export function useRequestItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      unwrap(
        api.POST('/legacy/items/{id}/requests', {
          params: { path: { id: itemId } },
          body: { reason },
        }),
      ),
    onSuccess: () => remember(queryClient),
  });
}

export function useCancelRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) =>
      unwrap(api.DELETE('/legacy/requests/{id}', { params: { path: { id: requestId } } })),
    onSuccess: () => remember(queryClient),
  });
}

/** Cola de espera de un objeto, en el orden en que toca entregarlo. */
export function useItemQueue(itemId: string, enabled: boolean) {
  return useQuery({
    queryKey: legacyKeys.queue(itemId),
    queryFn: async () =>
      (await unwrap(api.GET('/legacy/items/{id}/requests', { params: { path: { id: itemId } } })))
        .items,
    enabled,
  });
}

export function useHandover(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas['HandoverLegacyItemRequest']) =>
      unwrap(api.POST('/legacy/items/{id}/handover', { params: { path: { id: itemId } }, body })),
    onSuccess: () => remember(queryClient),
  });
}

export function useReturnLoan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ loanId, ...body }: { loanId: string } & Schemas['ReturnLegacyLoanRequest']) =>
      unwrap(api.POST('/legacy/loans/{id}/return', { params: { path: { id: loanId } }, body })),
    onSuccess: () => remember(queryClient),
  });
}

/** Préstamos sin devolver (`active`) o ya pasados de fecha (`overdue`). */
export function useLoans(status: 'active' | 'overdue', enabled = true) {
  return useQuery({
    queryKey: legacyKeys.loans(status),
    queryFn: async () =>
      (await unwrap(api.GET('/legacy/loans', { params: { query: { status } } }))).items,
    enabled,
  });
}

export function useStudentHistory(studentId: string) {
  return useQuery({
    queryKey: legacyKeys.history(studentId),
    queryFn: () =>
      unwrap(api.GET('/legacy/students/{id}/history', { params: { path: { id: studentId } } })),
  });
}

// --- Calendario, cifras y ranking (L5, RF-L04, RF-L06) ---

/** Lo disponible para un curso, por asignatura (aviso del calendario). */
export function useLegacySummary(courseId: string | undefined) {
  return useQuery({
    queryKey: legacyKeys.summary(courseId ?? ''),
    queryFn: async () =>
      (
        await unwrap(
          api.GET('/legacy/summary', { params: { query: { courseId: courseId ?? '' } } }),
        )
      ).items,
    enabled: !!courseId,
    staleTime: 5 * 60_000,
  });
}

export function useLegacyStats() {
  return useQuery({
    queryKey: legacyKeys.stats,
    queryFn: () => unwrap(api.GET('/legacy/stats')),
  });
}

export function useLegacyRanking() {
  return useQuery({
    queryKey: legacyKeys.ranking,
    queryFn: async () => (await unwrap(api.GET('/legacy/ranking'))).items,
    staleTime: 5 * 60_000,
  });
}

/** Euros escritos por una persona («12», «12,50», «12.5») a céntimos; null si no es válido. */
export function parseEuros(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}
