import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Lee los colores de tokens.css para que la comprobación no se separe nunca de los estilos.
const css = readFileSync('src/styles/tokens.css', 'utf8');
const darkStart = css.indexOf(":root[data-theme='dark']");

function readTokens(block: string): Map<string, string> {
  return new Map(
    [...block.matchAll(/--(color-[a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [
      m[1] ?? '',
      m[2] ?? '',
    ]),
  );
}

const light = readTokens(css.slice(0, darkStart));
// El tema oscuro solo cambia colores: lo que no redefine se hereda del claro.
const dark = new Map([...light, ...readTokens(css.slice(darkStart))]);
const THEMES = { claro: light, oscuro: dark };

function color(tokens: Map<string, string>, name: string): string {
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
  // Aviso de entrega atrasada dentro de la entrada (alumnado).
  ['color-danger', 'color-delivery-bg'],
  ['color-danger', 'color-surface-alt'],
  ['color-warning', 'color-warning-bg'],
  ['color-success', 'color-success-bg'],
  ['color-info', 'color-info-bg'],
  ['color-holiday', 'color-holiday-bg'],
  ['color-text', 'color-holiday-bg'],
  ['color-text', 'color-success-bg'],
  // Cuerpo de los avisos (Notice): texto normal sobre el fondo del tipo.
  ['color-text', 'color-info-bg'],
  ['color-text', 'color-warning-bg'],
  ['color-text', 'color-danger-bg'],
  ['color-on-primary', 'color-danger'],
  ['color-on-header', 'color-header'],
  ['color-on-header-muted', 'color-header'],
  ['color-exam', 'color-exam-bg'],
  ['color-delivery', 'color-delivery-bg'],
  ['color-event', 'color-event-bg'],
  ['color-course', 'color-course-bg'],
  ['color-icon', 'color-icon-bg'],
  ['color-icon', 'color-surface'],
  ['color-text', 'color-heat-0'],
  ['color-text', 'color-heat-1'],
  ['color-text', 'color-heat-2'],
  ['color-on-heat-3', 'color-heat-3'],
  ['color-warning', 'color-surface'],
  // Calendario: examen con relleno fuerte y evento con contorno sobre la superficie.
  ['color-on-exam-solid', 'color-exam-solid'],
  ['color-event', 'color-surface'],
];

// Bordes de campos y foco: contraste de 3:1 con el fondo (WCAG 1.4.11).
const UI_PAIRS: [string, string][] = [
  ['color-border-strong', 'color-surface'],
  ['color-border-strong', 'color-bg'],
  ['color-focus', 'color-surface'],
  ['color-focus', 'color-bg'],
  ['color-exam-dot', 'color-exam-bg'],
  ['color-delivery-dot', 'color-delivery-bg'],
  ['color-event-dot', 'color-event-bg'],
  ['color-chart', 'color-surface'],
  ['color-exam-solid', 'color-surface'],
  ['color-event-dot', 'color-surface'],
  // Punto de color de cada asignatura (va rodeado de la superficie).
  ['color-subject-0', 'color-surface'],
  ['color-subject-1', 'color-surface'],
  ['color-subject-2', 'color-surface'],
  ['color-subject-3', 'color-surface'],
  ['color-subject-4', 'color-surface'],
  ['color-subject-5', 'color-surface'],
  ['color-subject-6', 'color-surface'],
  ['color-subject-7', 'color-surface'],
  ['color-subject-8', 'color-surface'],
  ['color-subject-9', 'color-surface'],
  ['color-subject-10', 'color-surface'],
  ['color-subject-11', 'color-surface'],
  // Etiqueta de curso: texto sobre el color del curso.
  ['color-on-course', 'color-subject-0'],
  ['color-on-course', 'color-subject-1'],
  ['color-on-course', 'color-subject-2'],
  ['color-on-course', 'color-subject-3'],
  ['color-on-course', 'color-subject-4'],
  ['color-on-course', 'color-subject-5'],
  ['color-on-course', 'color-subject-6'],
  ['color-on-course', 'color-subject-7'],
  ['color-on-course', 'color-subject-8'],
  ['color-on-course', 'color-subject-9'],
  ['color-on-course', 'color-subject-10'],
  ['color-on-course', 'color-subject-11'],
];

describe('contraste de la identidad visual', () => {
  it('calcula el contraste como WCAG (negro sobre blanco = 21)', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });

  it('el tema oscuro redefine todos los colores del claro', () => {
    expect(darkStart).toBeGreaterThan(0);
    expect([...readTokens(css.slice(darkStart)).keys()].sort()).toEqual([...light.keys()].sort());
  });

  describe.each(Object.entries(THEMES))('tema %s', (_name, tokens) => {
    it.each(TEXT_PAIRS)('texto --%s sobre --%s llega a 4,5:1', (fg, bg) => {
      expect(contrast(color(tokens, fg), color(tokens, bg))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(UI_PAIRS)('borde --%s sobre --%s llega a 3:1', (fg, bg) => {
      expect(contrast(color(tokens, fg), color(tokens, bg))).toBeGreaterThanOrEqual(3);
    });
  });
});
