import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../src/components/Button';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { Notice } from '../../src/components/Notice';
import { TextField } from '../../src/components/TextField';
import { UNDO_DURATION_MS, UndoNotice } from '../../src/components/UndoNotice';
import { expectNoA11yViolations } from '../helpers/axe';

afterEach(() => {
  vi.useRealTimers();
});

describe('Button', () => {
  it('es de tipo "button" por defecto para no enviar formularios sin querer', () => {
    render(<Button>Guardar</Button>);
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute('type', 'button');
  });

  it('mientras está ocupado no se puede pulsar y lo anuncia', async () => {
    const onClick = vi.fn();
    render(
      <Button busy onClick={onClick}>
        Guardar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Guardar' });

    await userEvent.click(button);

    expect(onClick).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('tiene tamaño grande para el panel de administración', async () => {
    const { container } = render(
      <Button size="large" variant="danger" type="submit">
        Borrar curso
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveClass('btn', 'btn--danger', 'btn--large');
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
    await expectNoA11yViolations(container);
  });
});

describe('TextField', () => {
  it('enlaza etiqueta, ayuda y error para los lectores de pantalla', async () => {
    const { container } = render(
      <TextField
        label="Correo del centro"
        hint="Termina en @alu.edu.gva.es"
        error="El correo no es del centro"
        required
        type="email"
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Correo del centro' });

    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Termina en @alu.edu.gva.es El correo no es del centro',
    );
    await expectNoA11yViolations(container);
  });

  it('sin error no se marca como no válido ni tiene descripción vacía', () => {
    render(<TextField label="Nombre" />);
    const input = screen.getByRole('textbox', { name: 'Nombre' });

    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });
});

describe('Notice', () => {
  it('dice el tipo de aviso con texto, no solo con color', async () => {
    const { container } = render(
      <Notice tone="error" title="No se ha guardado" live="assertive">
        <p>Revisa la fecha.</p>
      </Notice>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Error:No se ha guardadoRevisa la fecha.');
    await expectNoA11yViolations(container);
  });

  it('se anuncia sin interrumpir con live="polite" y no se anuncia si es estático', () => {
    const { rerender } = render(
      <Notice tone="success" live="polite">
        Guardado
      </Notice>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Hecho:Guardado');

    rerender(<Notice tone="info">Guardado</Notice>);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each(['info', 'warning'] as const)('el tono %s lleva su clase', (tone) => {
    const { container } = render(<Notice tone={tone}>Texto</Notice>);
    expect(container.firstChild).toHaveClass(`notice--${tone}`);
  });
});

function DeleteExample({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Borrar examen
      </Button>
      <ConfirmDialog
        open={open}
        title="¿Borrar el examen?"
        confirmLabel="Sí, borrar"
        destructive
        onConfirm={() => {
          onConfirm();
          setOpen(false);
        }}
        onCancel={() => {
          setOpen(false);
        }}
      >
        <p>Se quitará del calendario de 1º DAW.</p>
      </ConfirmDialog>
    </>
  );
}

describe('ConfirmDialog', () => {
  it('pide confirmación con un título, el mensaje y "Cancelar" antes que la acción', async () => {
    const user = userEvent.setup();
    const { container } = render(<DeleteExample onConfirm={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Borrar examen' }));

    const dialog = screen.getByRole('dialog', { name: '¿Borrar el examen?' });
    expect(dialog).toHaveTextContent('Se quitará del calendario de 1º DAW.');
    const buttons = Array.from(dialog.querySelectorAll('button')).map((b) => b.textContent);
    expect(buttons).toEqual(['Cancelar', 'Sí, borrar']);
    await expectNoA11yViolations(container);
  });

  it('confirmar llama a la acción y cierra el diálogo', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<DeleteExample onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Borrar examen' }));
    await user.click(screen.getByRole('button', { name: 'Sí, borrar' }));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cancelar, o cerrar con Escape, no hace nada', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<DeleteExample onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Borrar examen' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Borrar examen' }));
    // El navegador cierra el diálogo con Escape y lanza "close".
    fireEvent(screen.getByRole('dialog'), new Event('close'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('UndoNotice', () => {
  it('anuncia lo hecho y ofrece "Deshacer"', async () => {
    const onUndo = vi.fn();
    const { container } = render(
      <UndoNotice message="Curso 1º DAW creado" onUndo={onUndo} onExpire={vi.fn()} />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Curso 1º DAW creado');
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(onUndo).toHaveBeenCalledOnce();
    await expectNoA11yViolations(container);
  });

  it('desaparece a los 10 segundos', () => {
    vi.useFakeTimers();
    const onExpire = vi.fn();
    render(<UndoNotice message="Hecho" onUndo={vi.fn()} onExpire={onExpire} />);

    act(() => {
      vi.advanceTimersByTime(UNDO_DURATION_MS - 1);
    });
    expect(onExpire).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it('el tiempo se detiene con el foco o el ratón encima y sigue al salir', () => {
    vi.useFakeTimers();
    const onExpire = vi.fn();
    render(<UndoNotice message="Hecho" onUndo={vi.fn()} onExpire={onExpire} />);
    const button = screen.getByRole('button', { name: 'Deshacer' });

    act(() => {
      vi.advanceTimersByTime(4_000);
    });
    act(() => {
      button.focus();
    });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(onExpire).not.toHaveBeenCalled();

    act(() => {
      button.blur();
    });
    act(() => {
      vi.advanceTimersByTime(5_999);
    });
    expect(onExpire).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onExpire).toHaveBeenCalledOnce();

    const container = button.closest('.undo-notice');
    if (!container) throw new Error('Falta el contenedor');
    fireEvent.mouseEnter(container);
    fireEvent.mouseLeave(container);
  });
});
