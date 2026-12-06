// Comprueba el presupuesto de JavaScript inicial (plan: menos de 200 KB comprimido con gzip).
// Cuenta los scripts y módulos precargados que enlaza dist/index.html, que son los que el
// navegador descarga antes de pintar la primera pantalla. Los trozos cargados después no cuentan.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT_BYTES = 200 * 1024;
const dist = 'dist';
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const files = [
  ...html.matchAll(/<(?:script[^>]+src|link[^>]+rel="modulepreload"[^>]+href)="\/([^"]+\.js)"/g),
].map((m) => m[1]);

if (files.length === 0) {
  process.stderr.write('No se ha encontrado JavaScript en dist/index.html\n');
  process.exit(1);
}

let total = 0;
for (const file of files) {
  const size = gzipSync(readFileSync(join(dist, file))).length;
  total += size;
  process.stdout.write(`${file}: ${(size / 1024).toFixed(1)} KB\n`);
}

const summary = `JavaScript inicial: ${(total / 1024).toFixed(1)} KB de ${LIMIT_BYTES / 1024} KB`;
if (total > LIMIT_BYTES) {
  process.stderr.write(`${summary}. Supera el presupuesto.\n`);
  process.exit(1);
}
process.stdout.write(`${summary}\n`);
