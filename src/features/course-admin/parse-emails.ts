/** Máximo de correos por envío que acepta el backend. */
export const MAX_EMAILS = 100;

/**
 * Saca los correos de un texto pegado (una lista de Excel, del correo, separados por
 * líneas, comas, punto y coma o espacios). Los pasa a minúsculas y quita repetidos,
 * conservando el orden. Los que no son del centro los rechaza el backend uno a uno.
 */
export function parseEmails(text: string): string[] {
  const seen = new Set<string>();
  for (const piece of text.split(/[\s,;]+/)) {
    // "Nombre <correo>" → correo
    const email = piece.replace(/^<|>$/g, '').trim().toLowerCase();
    if (email) seen.add(email);
  }
  return [...seen];
}
