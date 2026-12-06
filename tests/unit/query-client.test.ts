import { describe, expect, it } from 'vitest';
import { ApiError } from '../../src/api/client';
import { createQueryClient, shouldRetry } from '../../src/app/query-client';

describe('reintentos de las consultas', () => {
  it('reintenta fallos de red y del servidor, hasta dos veces', () => {
    expect(shouldRetry(0, new ApiError(0, 'NETWORK_ERROR', ''))).toBe(true);
    expect(shouldRetry(1, new ApiError(503, 'SERVER_ERROR', ''))).toBe(true);
    expect(shouldRetry(2, new ApiError(503, 'SERVER_ERROR', ''))).toBe(false);
    expect(shouldRetry(0, new Error('otro'))).toBe(true);
  });

  it('no reintenta errores 4xx', () => {
    expect(shouldRetry(0, new ApiError(403, 'FORBIDDEN', ''))).toBe(false);
    expect(shouldRetry(0, new ApiError(404, 'NOT_FOUND', ''))).toBe(false);
  });

  it('el cliente usa esta política y no reintenta mutaciones', () => {
    const options = createQueryClient().getDefaultOptions();
    expect(options.queries?.retry).toBe(shouldRetry);
    expect(options.mutations?.retry).toBe(false);
  });
});
