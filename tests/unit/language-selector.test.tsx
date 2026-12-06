import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../helpers/render-app';

describe('selector de idioma', () => {
  it('cambia el texto, el atributo lang y recuerda la elección', async () => {
    const user = userEvent.setup();
    renderApp('/entrar');
    await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });

    await user.selectOptions(screen.getByLabelText('Idioma'), 'Valencià');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Inicia la sessió');
    expect(document.documentElement.lang).toBe('ca-valencia');
    expect(localStorage.getItem('lang')).toBe('ca-valencia');

    await user.selectOptions(screen.getByLabelText('Idioma'), 'English');
    expect(screen.getByLabelText('Language')).toHaveValue('en');
    expect(screen.getByRole('link', { name: 'Skip to content' })).toBeInTheDocument();
  });

  it('marca cada opción con su idioma para los lectores de pantalla', async () => {
    renderApp('/entrar');
    expect(await screen.findByRole('option', { name: 'English' })).toHaveAttribute('lang', 'en');
  });
});
