import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

// `vite preview` sirve el build con las mismas cabeceras de seguridad que Vercel, para que
// las pruebas E2E fallen si algo choca con la CSP.
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;
const securityHeaders = Object.fromEntries(
  (vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? [])
    .filter((h) => h.key !== 'Strict-Transport-Security')
    .map((h) => [h.key, h.value.replace('; upgrade-insecure-requests', '')]),
);

// En desarrollo, /api/* se reenvía al backend local para que la cookie de sesión
// sea de primera parte, igual que en producción con el rewrite de Vercel (T005).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  preview: {
    headers: securityHeaders,
  },
  build: {
    target: 'es2023',
    sourcemap: false,
  },
});
