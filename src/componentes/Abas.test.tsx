import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Abas } from './Abas';
import { IndicadorEtapas } from './Etapas';

const PARTES = [
  { chave: 'a', rotulo: 'Primeira' },
  { chave: 'b', rotulo: 'Segunda' },
  { chave: 'c', rotulo: 'Terceira' },
] as const;

function Exemplo() {
  const [ativa, setAtiva] = useState<'a' | 'b' | 'c'>('a');
  return <Abas abas={PARTES} ativa={ativa} aoMudar={setAtiva} rotulo="Partes" id="exemplo" />;
}

describe('Abas da web', () => {
  it('deve trocar de aba com o clique e com as setas do teclado', async () => {
    render(<Exemplo />);
    expect(screen.getByRole('tab', { name: 'Primeira' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Segunda' }));
    expect(screen.getByRole('tab', { name: 'Segunda' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Terceira' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Terceira' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('IndicadorEtapas', () => {
  it('deve marcar a etapa atual para o leitor de tela', () => {
    render(<IndicadorEtapas etapas={['Dados', 'Pet', 'Revisão']} atual={1} rotulo="Etapas" />);
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Pet');
  });
});
