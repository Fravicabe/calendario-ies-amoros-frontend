import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface VercelConfig {
  rewrites: { source: string; destination: string }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;
const globalHeaders = new Map(
  config.headers.find((h) => h.source === '/(.*)')?.headers.map((h) => [h.key, h.value]),
);
const csp = globalHeaders.get('Content-Security-Policy') ?? '';

// Las cabeceras de seguridad del plan (principio I de la constitución) no se pueden perder
// en un cambio de vercel.json sin que falle el CI.
describe('vercel.json', () => {
  it('reenvía /api/* al backend para que la cookie de sesión sea de primera parte', () => {
    expect(config.rewrites[0]).toEqual({
      source: '/api/:path*',
      destination: 'https://calendario-ies-amoros-backend.vercel.app/api/:path*',
    });
  });

  it('sirve index.html en las demás rutas sin capturar /api', () => {
    expect(config.rewrites[1]?.destination).toBe('/index.html');
    expect(new RegExp(`^${config.rewrites[1]?.source ?? ''}$`).test('/api/v1/health')).toBe(false);
    expect(new RegExp(`^${config.rewrites[1]?.source ?? ''}$`).test('/calendario')).toBe(true);
  });

  it.each([
    "default-src 'self'",
    "script-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    // blob: solo para ver las fotos de Legado antes de subirlas; nunca en script-src.
    "img-src 'self' data: blob:",
  ])('la CSP incluye %s', (directive) => {
    expect(csp.split('; ')).toContain(directive);
  });

  it('la CSP no permite scripts en línea ni eval', () => {
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);
  });

  it('envía HSTS, nosniff y Referrer-Policy', () => {
    expect(globalHeaders.get('Strict-Transport-Security')).toMatch(/max-age=\d{8,}/);
    expect(globalHeaders.get('X-Content-Type-Options')).toBe('nosniff');
    expect(globalHeaders.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });
});
