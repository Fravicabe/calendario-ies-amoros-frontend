/**
 * Verificación en dos pasos del personal: oculta por ahora (decisión del usuario, 2026-12-11:
 * no se va a usar de momento). El backend la sigue admitiendo y el acceso sigue pidiendo el
 * código a quien ya la tenga activada; solo se ocultan la sección de Ajustes y el botón de
 * la administración para quitarla. Para volver a mostrarla: variable `VITE_TWO_FACTOR=true`
 * en Vercel y volver a desplegar.
 */
export const TWO_FACTOR_UI = import.meta.env.VITE_TWO_FACTOR === 'true';
