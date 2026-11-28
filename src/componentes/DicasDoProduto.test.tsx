import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DicasDoProduto } from './DicasDoProduto';

describe('Legenda do produto (tooltip)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('deve trocar a legenda do navegador pelo balão do produto e manter o nome para o leitor de tela', () => {
    render(
      <>
        <button type="button" title="Favoritar Agenda">
          ★
        </button>
        <DicasDoProduto />
      </>,
    );
    const botao = screen.getByRole('button');
    fireEvent.pointerOver(botao);
    // O title sai (o navegador não mostra a dele) e o texto continua como descrição.
    expect(botao).not.toHaveAttribute('title');
    expect(botao).toHaveAttribute('aria-description', 'Favoritar Agenda');
    act(() => {
      vi.advanceTimersByTime(400);
    });
    const balao = document.querySelector('.dica');
    expect(balao).toHaveTextContent('Favoritar Agenda');
    expect(balao).toHaveClass('dica--visivel');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(balao).not.toHaveClass('dica--visivel');
  });

  it('deve dar nome ao botão só de ícone e abrir a legenda pelo foco do teclado', () => {
    render(
      <>
        <button type="button" title="Configurações" />
        <DicasDoProduto />
      </>,
    );
    const botao = screen.getByRole('button');
    fireEvent.focusIn(botao);
    expect(screen.getByRole('button', { name: 'Configurações' })).toBe(botao);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(document.querySelector('.dica--visivel')).toHaveTextContent('Configurações');
  });
});
