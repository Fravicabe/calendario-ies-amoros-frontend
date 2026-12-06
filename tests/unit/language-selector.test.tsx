import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';

describe('selector de idioma', () => {
  it('cambia el texto, el atributo lang y recuerda la elección', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('Idioma'), 'Valencià');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Calendari · IES Hermanos Amorós',
    );
    expect(document.documentElement.lang).toBe('ca-valencia');
    expect(localStorage.getItem('lang')).toBe('ca-valencia');

    await user.selectOptions(screen.getByLabelText('Idioma'), 'English');
    expect(screen.getByLabelText('Language')).toHaveValue('en');
  });

  it('marca cada opción con su idioma para los lectores de pantalla', () => {
    render(<App />);
    expect(screen.getByRole('option', { name: 'English' })).toHaveAttribute('lang', 'en');
  });
});
