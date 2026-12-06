import createClient, { type Middleware } from 'openapi-fetch';
import type { components, paths } from './schema';

/** Esquemas del contrato del backend (fuente de verdad: su openapi.json). */
export type Schemas = components['schemas'];
export type User = Schemas['User'];
export type MyCourse = Schemas['MyCourse'];

export const API_BASE_PATH = '/api/v1';
export const CSRF_HEADER = 'X-CSRF-Token';
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
// Solo estas respuestas traen un token CSRF nuevo; las demás no se leen dos veces.
const CSRF_SOURCES = ['/auth/login', '/auth/activate', '/auth/me', '/auth/password'];

/**
 * Token CSRF de la sesión actual. Vive solo en memoria: nunca en localStorage ni en
 * sessionStorage (plan, restricciones). Al recargar la página se recupera con GET /auth/me.
 */
let csrfToken: string | null = null;

export function getCsrfToken(): string | null {
  return csrfToken;
}

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

const sessionEndedListeners = new Set<() => void>();

/**
 * Avisa cuando una sesión que existía deja de valer (caducada o cerrada en otro sitio): el
 * backend responde 401 a una petición hecha con sesión. Devuelve la función para darse de baja.
 */
export function onSessionEnded(listener: () => void): () => void {
  sessionEndedListeners.add(listener);
  return () => sessionEndedListeners.delete(listener);
}

/** Error de la API con el código estable del backend, para traducirlo en la interfaz. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function isErrorBody(body: unknown): body is Schemas['Error'] {
  if (typeof body !== 'object' || body === null || !('error' in body)) return false;
  const { error } = body;
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  );
}

export function toApiError(status: number, body: unknown): ApiError {
  if (isErrorBody(body)) {
    return new ApiError(status, body.error.code, body.error.message, body.error.details);
  }
  return new ApiError(
    status,
    status >= 500 ? 'SERVER_ERROR' : 'UNKNOWN_ERROR',
    `HTTP ${String(status)}`,
  );
}

function pathOf(request: Request): string {
  return new URL(request.url).pathname.slice(API_BASE_PATH.length);
}

const sessionMiddleware: Middleware = {
  onRequest({ request }) {
    if (UNSAFE_METHODS.has(request.method) && csrfToken !== null) {
      request.headers.set(CSRF_HEADER, csrfToken);
    }
    return request;
  },
  async onResponse({ request, response }) {
    const path = pathOf(request);
    if (response.status === 401) {
      // Un 401 sin sesión (contraseña incorrecta, visitante) no es una expulsión.
      if (csrfToken !== null) {
        csrfToken = null;
        sessionEndedListeners.forEach((listener) => {
          listener();
        });
      }
      return response;
    }
    if (response.ok && path === '/auth/logout') {
      csrfToken = null;
    } else if (response.ok && CSRF_SOURCES.includes(path)) {
      const body: unknown = await response.clone().json();
      if (typeof body === 'object' && body !== null && 'csrfToken' in body) {
        const { csrfToken: token } = body;
        if (typeof token === 'string') csrfToken = token;
      }
    }
    return response;
  },
};

/**
 * Cliente tipado de la API. Las rutas, parámetros y respuestas salen de schema.d.ts, generado
 * desde el contrato del backend: si el contrato cambia y el código no encaja, no compila.
 * Va siempre al mismo origen (/api/v1, que Vercel reenvía al backend), así que la cookie de
 * sesión HttpOnly viaja sola y JavaScript nunca la ve.
 */
export const api = createClient<paths>({
  baseUrl: new URL(API_BASE_PATH, window.location.origin).href,
  credentials: 'same-origin',
  // Se busca fetch en cada llamada (no al cargar el módulo) para que MSW pueda interceptarla.
  fetch: (request) => globalThis.fetch(request),
});
api.use(sessionMiddleware);

interface ApiResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * Devuelve los datos de una llamada o lanza un ApiError. Pensado para TanStack Query:
 * `queryFn: () => unwrap(api.GET('/auth/me'))`. Un fallo de red se convierte en NETWORK_ERROR.
 */
export async function unwrap<T>(call: Promise<ApiResult<T>>): Promise<T> {
  let result: ApiResult<T>;
  try {
    result = await call;
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    throw new ApiError(0, 'NETWORK_ERROR', 'No se puede conectar con el servidor', cause);
  }
  const { data, error, response } = result;
  if (!response.ok || error !== undefined) throw toApiError(response.status, error);
  return data as T;
}
