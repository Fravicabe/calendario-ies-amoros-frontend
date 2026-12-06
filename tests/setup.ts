import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { setCsrfToken } from '../src/api/client';
import { i18n } from '../src/i18n';
import { server } from './mocks/server';

// Una petición sin manejador hace fallar el test: así ningún test llama a la API real.
beforeAll(async () => {
  server.listen({ onUnhandledFrame: 'error' });
  await i18n.changeLanguage('es');
});
afterEach(async () => {
  cleanup();
  server.resetHandlers();
  localStorage.clear();
  setCsrfToken(null);
  await i18n.changeLanguage('es');
});
afterAll(() => {
  server.close();
});
