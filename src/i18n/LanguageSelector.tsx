import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage, isLanguage, LANGUAGES } from '.';
import './language-selector.css';

export function LanguageSelector() {
  const { t, i18n } = useTranslation();
  const id = useId();

  return (
    <div className="language-selector">
      <label htmlFor={id}>{t('language.label')}</label>
      <select
        id={id}
        value={i18n.language}
        onChange={(event) => {
          const { value } = event.target;
          if (isLanguage(value)) void changeLanguage(value);
        }}
      >
        {LANGUAGES.map((language) => (
          // Cada idioma se escribe en su propia lengua, con su lang para los lectores de pantalla.
          <option key={language} value={language} lang={language}>
            {t(`language.${language}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
