import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { setCsrfToken } from '../src/api/client';
import { i18n } from '../src/i18n';
import { installMatchMedia, resetMatchMedia } from './helpers/match-media';
import { server } from './mocks/server';

installMatchMedia();

// jsdom no implementa showModal ni close de <dialog>: imitación mínima para los tests de
// componentes. El comportamiento real (foco atrapado, Escape) se prueba en los E2E.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

// Una petición sin manejador hace fallar el test: así ningún test llama a la API real.
beforeAll(async () => {
  server.listen({ onUnhandledFrame: 'error' });
  await i18n.changeLanguage('es');
});
afterEach(async () => {
  cleanup();
  server.resetHandlers();
  localStorage.clear();
  resetMatchMedia();
  delete document.documentElement.dataset.theme;
  setCsrfToken(null);
  await i18n.changeLanguage('es');
});
afterAll(() => {
  server.close();
});
