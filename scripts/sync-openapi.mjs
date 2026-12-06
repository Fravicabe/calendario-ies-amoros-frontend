// Copia el contrato OpenAPI del backend y regenera los tipos de la API.
// Uso: npm run api:sync (por defecto busca el backend en ../calendario-ies-amoros-backend;
// otra ruta con BACKEND_DIR=/ruta/al/backend npm run api:sync).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const backendDir = resolve(process.env.BACKEND_DIR ?? '../calendario-ies-amoros-backend');
if (!existsSync(resolve(backendDir, 'package.json'))) {
  process.stderr.write(`No se encuentra el backend en ${backendDir}. Usa BACKEND_DIR=...\n`);
  process.exit(1);
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npm, ['run', 'openapi', '--', resolve('openapi.json')], {
  cwd: backendDir,
  stdio: 'inherit',
});
execFileSync(npm, ['run', 'api:types'], { stdio: 'inherit' });
