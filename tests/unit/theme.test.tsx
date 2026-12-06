import { readFileSync } from 'node:fs';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  applyTheme,
  getThemePreference,
  setThemePreference,
  watchSystemTheme,
} from '../../src/theme/theme';
import { i18n } from '../../src/i18n';
import { expectNoA11yViolations } from '../helpers/axe';
import { listenerCount, setDevicePrefersDark } from '../helpers/match-media';
import { renderApp, signInAs } from '../helpers/render-app';
import { fakeStudent } from '../mocks/data';

const theme = () => document.documentElement.dataset.theme;

describe('tema claro u oscuro', () => {
  it('por defecto sigue al dispositivo', () => {
    expect(getThemePreference()).toBe('system');
    applyTheme();
    expect(theme()).toBe('light');

    setDevicePrefersDark(true);
    applyTheme();
    expect(theme()).toBe('dark');
  });

  it('una elección fija gana al dispositivo y se recuerda', () => {
    setDevicePrefersDark(true);
    setThemePreference('light');
    expect(theme()).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');

    setThemePreference('dark');
    expect(getThemePreference()).toBe('dark');
    expect(theme()).toBe('dark');
  });

  it('volver a automático borra la elección guardada', () => {
    setThemePreference('dark');
    setThemePreference('system');
    expect(localStorage.getItem('theme')).toBeNull();
    expect(theme()).toBe('light');
  });

  it('ignora valores guardados que no conoce', () => {
    localStorage.setItem('theme', '<script>');
    expect(getThemePreference()).toBe('system');
  });

  it('cambia en vivo cuando cambia el dispositivo, salvo con una elección fija', () => {
    const stop = watchSystemTheme();
    applyTheme();

    setDevicePrefersDark(true);
    expect(theme()).toBe('dark');

    setThemePreference('light');
    setDevicePrefersDark(false);
    setDevicePrefersDark(true);
    expect(theme()).toBe('light');

    stop();
    expect(listenerCount()).toBe(0);
  });
});

describe('public/theme.js (antes de pintar)', () => {
  const script = readFileSync('public/theme.js', 'utf8');
  // Se ejecuta el archivo servido tal cual para comprobar que aplica la misma regla.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- código propio del repo
  const run = new Function(script) as () => void;

  it.each([
    [null, false, 'light'],
    [null, true, 'dark'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['otro', true, 'dark'],
  ])('guardado %s, dispositivo oscuro %s → %s', (stored, deviceDark, expected) => {
    if (stored) localStorage.setItem('theme', stored);
    setDevicePrefersDark(deviceDark);
    run();
    expect(theme()).toBe(expected);
  });

  it('lo carga index.html como archivo externo (la CSP no permite scripts en línea)', () => {
    const html = readFileSync('index.html', 'utf8');
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head).toContain('<script src="/theme.js"></script>');
  });
});

describe('selector de apariencia en Preferencias', () => {
  it('muestra las tres opciones, marca la actual y cambia el tema', async () => {
    const user = userEvent.setup();
    signInAs(fakeStudent);
    const { container } = renderApp('/preferencias');

    const group = await screen.findByRole('group', { name: 'Tema' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Automático (como el dispositivo)' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Oscuro' }));
    expect(screen.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
    expect(theme()).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');

    await user.click(screen.getByRole('radio', { name: 'Claro' }));
    expect(theme()).toBe('light');

    await expectNoA11yViolations(container);
  });

  it('está traducido', async () => {
    await i18n.changeLanguage('en');
    signInAs(fakeStudent);
    renderApp('/preferencias');
    expect(await screen.findByRole('group', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeInTheDocument();
  });
});
