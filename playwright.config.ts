import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// En el entorno de desarrollo de Claude el navegador está preinstalado en otra ruta.
const executablePath = process.env.PW_CHROMIUM_PATH;

/**
 * Pruebas E2E con Playwright y axe contra el build de producción (vite preview, con las
 * mismas cabeceras de seguridad que Vercel). La API se simula en cada test con page.route.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    trace: 'off',
    locale: 'es-ES',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    // El ancho mínimo de la especificación: 360 px (móvil pequeño).
    {
      name: 'movil-360',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
