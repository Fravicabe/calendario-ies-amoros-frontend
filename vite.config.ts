import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En desarrollo, /api/* se reenvía al backend local para que la cookie de sesión
// sea de primera parte, igual que en producción con el rewrite de Vercel (T005).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  build: {
    target: 'es2023',
    sourcemap: false,
  },
});
