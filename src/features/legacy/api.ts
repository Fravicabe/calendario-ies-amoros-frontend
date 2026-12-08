import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { api, unwrap, type Schemas } from '../../api/client';

export type LegacyItem = Schemas['LegacyItem'];
export type LegacyStatus = LegacyItem['status'];
export type LegacyKind = LegacyItem['kind'];
export type LegacyCondition = LegacyItem['condition'];
export type NewLegacyItem = Schemas['CreateLegacyItemRequest'];
export type LegacyItemChanges = Schemas['UpdateLegacyItemRequest'];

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
              limit: 24,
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

export function useLegacyItem(id: string) {
  return useQuery({
    queryKey: legacyKeys.item(id),
    queryFn: () => unwrap(api.GET('/legacy/items/{id}', { params: { path: { id } } })),
  });
}

/** Tras cualquier cambio: el objeto queda al día y las listas se vuelven a pedir. */
function remember(queryClient: QueryClient, item: LegacyItem) {
  queryClient.setQueryData(legacyKeys.item(item.id), item);
  return queryClient.invalidateQueries({ queryKey: [...legacyKeys.all, 'items'] });
}

export function useProposeItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: NewLegacyItem) => unwrap(api.POST('/legacy/items', { body })),
    onSuccess: (item) => remember(queryClient, item),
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

/** Euros escritos por una persona («12», «12,50», «12.5») a céntimos; null si no es válido. */
export function parseEuros(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}
