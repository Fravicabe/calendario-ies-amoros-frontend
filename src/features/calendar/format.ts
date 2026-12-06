import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { fromIso } from './dates';

/** Formatos de fecha en el idioma de la interfaz. */
export function useDateFormat() {
  const { i18n } = useTranslation();
  const language = i18n.language;
  return useMemo(() => {
    const make = (options: Intl.DateTimeFormatOptions) => {
      const format = new Intl.DateTimeFormat(language, options);
      return (day: string) => format.format(fromIso(day));
    };
    const range = new Intl.DateTimeFormat(language, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return {
      /** "lunes, 7 de diciembre de 2026" */
      full: make({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      /** "lunes, 7 de diciembre" */
      dayHeading: make({ weekday: 'long', day: 'numeric', month: 'long' }),
      /** "7 dic" */
      short: make({ day: 'numeric', month: 'short' }),
      /** "diciembre de 2026" */
      month: make({ month: 'long', year: 'numeric' }),
      /** "L" */
      weekdayNarrow: make({ weekday: 'narrow' }),
      /** "lunes" */
      weekdayLong: make({ weekday: 'long' }),
      dayNumber: make({ day: 'numeric' }),
      /** "7–13 dic 2026" */
      range: (from: string, to: string) => range.formatRange(fromIso(from), fromIso(to)),
    };
  }, [language]);
}
