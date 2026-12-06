import { describe, expect, it } from 'vitest';
import { detectLanguage, isLanguage } from '../../src/i18n';
import caValencia from '../../src/i18n/ca-valencia.json';
import en from '../../src/i18n/en.json';
import es from '../../src/i18n/es.json';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe('detectLanguage', () => {
  it('usa el idioma guardado si es válido', () => {
    expect(detectLanguage('en', ['es-ES'])).toBe('en');
  });

  it('ignora un idioma guardado que no existe', () => {
    expect(detectLanguage('fr', ['en-GB'])).toBe('en');
  });

  it.each(['ca', 'ca-ES', 'ca-ES-valencia', 'CA-es'])('muestra valenciano para %s', (tag) => {
    expect(detectLanguage(null, [tag])).toBe('ca-valencia');
  });

  it('elige el primer idioma del navegador que conoce', () => {
    expect(detectLanguage(null, ['fr-FR', 'es-ES', 'en'])).toBe('es');
  });

  it('usa castellano si no conoce ninguno', () => {
    expect(detectLanguage(null, ['fr-FR', 'de'])).toBe('es');
    expect(detectLanguage(null, [])).toBe('es');
  });
});

describe('isLanguage', () => {
  it('solo acepta los tres idiomas del centro', () => {
    expect(isLanguage('ca-valencia')).toBe(true);
    expect(isLanguage('ca')).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });
});

describe('traducciones', () => {
  it('valenciano e inglés tienen las mismas claves que castellano', () => {
    expect(keys(caValencia).sort()).toEqual(keys(es).sort());
    expect(keys(en).sort()).toEqual(keys(es).sort());
  });
});
