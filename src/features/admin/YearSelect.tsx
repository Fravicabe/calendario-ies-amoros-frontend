import { useId } from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  value: string;
  years: readonly string[];
  onChange: (year: string) => void;
}

/** Selector del curso académico, con etiqueta visible. */
export function YearSelect({ value, years, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">
        {t('admin.courses.year')}
      </label>
      <select
        id={id}
        className="field__input"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </div>
  );
}
