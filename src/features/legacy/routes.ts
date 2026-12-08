import type { RouteObject } from 'react-router';

/** Pantallas de Legado, cargadas bajo demanda: no pesan en la descarga inicial. */
export const legacyRoutes: RouteObject[] = [
  {
    index: true,
    lazy: async () => ({ Component: (await import('./CatalogPage')).CatalogPage }),
  },
  {
    path: 'nuevo',
    lazy: async () => ({ Component: (await import('./ProposePage')).ProposePage }),
  },
  {
    path: 'mis-cosas',
    lazy: async () => ({ Component: (await import('./MinePage')).MinePage }),
  },
  {
    path: ':id',
    lazy: async () => ({ Component: (await import('./ItemPage')).ItemPage }),
  },
];
