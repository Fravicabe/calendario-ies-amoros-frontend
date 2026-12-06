import 'i18next';
import type es from './es.json';

// Las claves de traducción se comprueban en tiempo de compilación contra es.json.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof es };
  }
}
