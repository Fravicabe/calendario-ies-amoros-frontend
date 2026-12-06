// Fija el tema antes de pintar la página para que no haya destello claro en modo oscuro.
// Es un archivo aparte porque la CSP no permite scripts en línea. La lógica completa
// (cambios del dispositivo y selector en Preferencias) está en src/theme/theme.ts.
(() => {
  let stored = null;
  try {
    stored = localStorage.getItem('theme');
  } catch {
    // Sin acceso a localStorage se sigue al dispositivo.
  }
  const dark =
    stored === 'dark' ||
    (stored !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
