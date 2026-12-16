import i18n, { type BackendModule, type ResourceKey } from 'i18next';
import { initReactI18next } from 'react-i18next';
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

/**
 * El castellano va en el paquete inicial (es el idioma de reserva); el valenciano y el
 * inglés se descargan solo si se eligen, para no gastar el presupuesto de JavaScript inicial.
 */
const otherLanguages: BackendModule = {
  type: 'backend',
  init: () => undefined,
  read: (language, _namespace, callback) => {
    const load: Promise<{ default: ResourceKey }> | null =
      language === 'ca-valencia'
        ? import('./ca-valencia.json')
        : language === 'en'
          ? import('./en.json')
          : null;
    if (!load) {
      callback(null, {});
      return;
    }
    load.then(
      (bundle) => {
        callback(null, bundle.default);
      },
      (error: unknown) => {
        callback(error instanceof Error ? error : new Error(String(error)), null);
      },
    );
  },
};

await i18n
  .use(otherLanguages)
  .use(initReactI18next)
  .init({
    resources: { es: { translation: es } },
    // Con `resources` solo para el castellano, el resto lo pide a `otherLanguages`.
    partialBundledLanguages: true,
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
