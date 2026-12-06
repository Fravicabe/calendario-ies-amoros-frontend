import { useTranslation } from 'react-i18next';
import {
  isThemePreference,
  setThemePreference,
  THEME_PREFERENCES,
  useThemePreference,
} from './theme';
import './theme-selector.css';

export function ThemeSelector() {
  const { t } = useTranslation();
  const preference = useThemePreference();

  return (
    <fieldset className="theme-selector">
      <legend>{t('theme.label')}</legend>
      {THEME_PREFERENCES.map((option) => (
        <label key={option} className="theme-selector__option">
          <input
            type="radio"
            name="theme"
            value={option}
            checked={preference === option}
            onChange={(event) => {
              const { value } = event.target;
              if (isThemePreference(value)) setThemePreference(value);
            }}
          />
          {t(`theme.${option}`)}
        </label>
      ))}
    </fieldset>
  );
}
