import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CamposDoProduto } from './CamposDoProduto';

function Lista({ aoMudar }: { aoMudar: (v: string) => void }) {
  const [valor, setValor] = useState('');
  return (
    <label>
      Pet
      <select
        value={valor}
        onChange={(e) => {
          setValor(e.target.value);
          aoMudar(e.target.value);
        }}
      >
        <option value="">Escolha</option>
        {['Bento', 'Bolota', 'Dona Lenta', 'Fred', 'Kiwi', 'Luna', 'Mel', 'Nina', 'Pipoca'].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

function Data({ aoMudar }: { aoMudar: (v: string) => void }) {
  const [valor, setValor] = useState('2026-11-25');
  return (
    <label>
      Data
      <input
        type="date"
        required
        value={valor}
        onChange={(e) => {
          setValor(e.target.value);
          aoMudar(e.target.value);
        }}
      />
    </label>
  );
}

describe('Campos do produto (lista, calendário e horas)', () => {
  afterEach(cleanup);

  it('deve abrir a lista do produto com busca e escolher a opção pelo teclado', async () => {
    const aoMudar = vi.fn();
    render(
      <>
        <Lista aoMudar={aoMudar} />
        <CamposDoProduto />
      </>,
    );
    fireEvent.mouseDown(screen.getByLabelText('Pet'));
    const lista = await screen.findByRole('listbox', { name: 'Pet' });
    expect(within(lista).getAllByRole('option')).toHaveLength(10);
    // Com muitas opções, a lista ganha a busca (sem acento e sem maiúscula).
    await userEvent.type(screen.getByLabelText('Buscar em Pet'), 'LU');
    expect(within(lista).getAllByRole('option').map((o) => o.textContent)).toEqual(['Luna']);
    await userEvent.keyboard('{Enter}');
    expect(aoMudar).toHaveBeenCalledWith('Luna');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('deve manter a lista aberta ao arrastar a tela para rolar e fechar com um toque fora', async () => {
    render(
      <>
        <p>Fora</p>
        <Lista aoMudar={vi.fn()} />
        <CamposDoProduto />
      </>,
    );
    fireEvent.mouseDown(screen.getByLabelText('Pet'));
    await screen.findByRole('listbox', { name: 'Pet' });
    // Começar a arrastar fora (com o teclado aberto, para rolar) não fecha.
    fireEvent.touchStart(screen.getByText('Fora'), { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.scroll(document);
    expect(screen.getByRole('listbox', { name: 'Pet' })).toBeInTheDocument();
    // O toque de verdade fora (que vira mousedown) fecha.
    fireEvent.mouseDown(screen.getByText('Fora'));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('deve escolher o dia no calendário do produto e fechar só ele com Esc', async () => {
    const aoMudar = vi.fn();
    render(
      <>
        <Data aoMudar={aoMudar} />
        <CamposDoProduto />
      </>,
    );
    fireEvent.mouseDown(screen.getByLabelText('Data'));
    const calendario = await screen.findByRole('grid', { name: 'novembro de 2026' });
    await userEvent.click(within(calendario).getByRole('button', { name: /^27 de novembro de 2026/ }));
    expect(aoMudar).toHaveBeenCalledWith('2026-11-27');

    fireEvent.mouseDown(screen.getByLabelText('Data'));
    await screen.findByRole('grid');
    await userEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByRole('grid', { name: 'dezembro de 2026' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    // Campo obrigatório: o calendário não oferece "Limpar".
    fireEvent.mouseDown(screen.getByLabelText('Data'));
    expect(await screen.findByRole('grid')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Limpar' })).not.toBeInTheDocument();
  });
});
