import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { FoldableList, type FoldGroup } from '../../src/components/FoldableList';
import '../../src/i18n';
import { expectNoA11yViolations } from '../helpers/axe';

interface Item {
  id: string;
  name: string;
}

const groups: FoldGroup<Item>[] = ['1º DAW', '2º DAW', '1º SMR', '2º SMR'].map((title, i) => ({
  id: `g${String(i)}`,
  title,
  items: [
    { id: `a${String(i)}`, name: `Programación ${title}` },
    { id: `b${String(i)}`, name: i === 1 ? 'Despliegue' : `Redes ${title}` },
  ],
}));

function setup() {
  return render(
    <FoldableList
      storageKey="test"
      searchLabel="Buscar"
      listLabel="Asignaturas"
      groups={groups}
      itemKey={(item) => item.id}
      searchText={(item) => item.name}
      renderItem={(item) => <li>{item.name}</li>}
    />,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('lista plegable', () => {
  it('con muchos grupos empieza cerrada y se abre y cierra con el botón', async () => {
    const user = userEvent.setup();
    const { container } = setup();
    const first = screen.getByRole('button', { name: /1º DAW/ });
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Programación 1º DAW')).not.toBeVisible();
    await user.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Programación 1º DAW')).toBeVisible();
    await expectNoA11yViolations(container);
    await user.click(first);
    expect(screen.getByText('Programación 1º DAW')).not.toBeVisible();
  });

  it('abrir todos y cerrar todos', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Abrir todos' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(8);
    await user.click(screen.getByRole('button', { name: 'Cerrar todos' }));
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('busca sin tildes ni mayúsculas, abre los grupos con resultados y anuncia el número', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByLabelText('Buscar'), 'DESPLIEGUE');
    expect(screen.getByRole('status')).toHaveTextContent('1 resultado');
    expect(screen.getByText('Despliegue')).toBeVisible();
    expect(screen.queryByRole('button', { name: /1º SMR/ })).toBeNull();
    await user.clear(screen.getByLabelText('Buscar'));
    await user.type(screen.getByLabelText('Buscar'), 'programacion 1');
    expect(screen.getByRole('status')).toHaveTextContent('2 resultados');
    await user.clear(screen.getByLabelText('Buscar'));
    await user.type(screen.getByLabelText('Buscar'), 'zzz');
    expect(screen.getByText('No hay nada que coincida con la búsqueda.')).toBeInTheDocument();
  });

  it('buscar por el nombre del grupo enseña el grupo entero', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByLabelText('Buscar'), '2º smr');
    const group = screen.getByRole('button', { name: /2º SMR/ }).closest('section');
    if (!group) throw new Error('Falta el grupo');
    expect(within(group).getAllByRole('listitem')).toHaveLength(2);
  });

  it('recuerda lo que se dejó abierto', async () => {
    const user = userEvent.setup();
    const first = setup();
    await user.click(screen.getByRole('button', { name: /2º DAW/ }));
    first.unmount();
    setup();
    expect(screen.getByRole('button', { name: /2º DAW/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /1º DAW/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
