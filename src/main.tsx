import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './i18n';
import './styles/global.css';
import { applyTheme, watchSystemTheme } from './theme/theme';

const root = document.getElementById('root');
if (!root) {
  throw new Error('No se encuentra el elemento #root');
}

// public/theme.js ya lo fijó antes de pintar; aquí se repite por si no cargó y se siguen
// los cambios del dispositivo.
applyTheme();
watchSystemTheme();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
