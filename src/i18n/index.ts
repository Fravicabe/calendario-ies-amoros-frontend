import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import caValencia from './ca-valencia.json';
import en from './en.json';
import es from './es.json';

export const LANGUAGES = ['es', 'ca-valencia', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

const STORAGE_KEY = 'lang';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/**
 * Elige el idioma inicial: el guardado por la persona, si no el del navegador y, si no,
 * castellano. Cualquier variante del catalán (ca, ca-ES, ca-ES-valencia) se muestra en
 * valenciano. Solo se guarda el código de idioma, nunca datos personales.
 */
export function detectLanguage(
  stored: string | null,
  browserLanguages: readonly string[],
): Language {
  if (isLanguage(stored)) return stored;
  for (const tag of browserLanguages) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'ca') return 'ca-valencia';
    if (base === 'es') return 'es';
    if (base === 'en') return 'en';
  }
  return 'es';
}

function readStoredLanguage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function changeLanguage(language: Language): Promise<void> {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Sin almacenamiento (modo privado estricto): el idioma vale solo para esta visita.
  }
  await i18n.changeLanguage(language);
}

// El atributo lang de <html> sigue al idioma para lectores de pantalla y traductores.
i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language;
});

await i18n.use(initReactI18next).init({
  resources: {
    es: { translation: es },
    'ca-valencia': { translation: caValencia },
    en: { translation: en },
  },
  lng: detectLanguage(readStoredLanguage(), navigator.languages),
  fallbackLng: 'es',
  supportedLngs: LANGUAGES,
  // i18next no debe recortar ca-valencia a ca.
  nonExplicitSupportedLngs: false,
  load: 'currentOnly',
  // React ya escapa el texto: escapar aquí lo haría dos veces.
  interpolation: { escapeValue: false },
  returnNull: false,
});

export { i18n };
