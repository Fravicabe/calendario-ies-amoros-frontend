import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Lee los colores de tokens.css para que la comprobación no se separe nunca de los estilos.
const css = readFileSync('src/styles/tokens.css', 'utf8');
const tokens = new Map(
  [...css.matchAll(/--(color-[a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
);

function color(name: string): string {
  const value = tokens.get(name);
  if (!value) throw new Error(`No existe --${name} en tokens.css`);
  return value;
}

// Luminancia relativa y contraste según WCAG 2.1.
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT_PAIRS: [string, string][] = [
  ['color-text', 'color-bg'],
  ['color-text', 'color-surface'],
  ['color-text', 'color-surface-alt'],
  ['color-text-muted', 'color-bg'],
  ['color-text-muted', 'color-surface'],
  ['color-text-muted', 'color-surface-alt'],
  ['color-primary', 'color-bg'],
  ['color-primary', 'color-surface'],
  ['color-primary-hover', 'color-surface-alt'],
  ['color-on-primary', 'color-primary'],
  ['color-on-primary', 'color-primary-hover'],
  ['color-danger', 'color-danger-bg'],
  ['color-danger', 'color-surface'],
  ['color-warning', 'color-warning-bg'],
  ['color-success', 'color-success-bg'],
  ['color-info', 'color-info-bg'],
  ['color-holiday', 'color-holiday-bg'],
  ['color-text', 'color-holiday-bg'],
];

// Bordes de campos y foco: contraste de 3:1 con el fondo (WCAG 1.4.11).
const UI_PAIRS: [string, string][] = [
  ['color-border-strong', 'color-surface'],
  ['color-border-strong', 'color-bg'],
  ['color-focus', 'color-surface'],
  ['color-focus', 'color-bg'],
];

describe('contraste de la identidad visual', () => {
  it('calcula el contraste como WCAG (negro sobre blanco = 21)', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });

  it.each(TEXT_PAIRS)('texto --%s sobre --%s llega a 4,5:1', (fg, bg) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(UI_PAIRS)('borde --%s sobre --%s llega a 3:1', (fg, bg) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(3);
  });
});
