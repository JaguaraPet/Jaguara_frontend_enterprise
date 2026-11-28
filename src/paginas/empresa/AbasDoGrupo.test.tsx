import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { AbasDoGrupo } from './AbasDoGrupo';

function Onde() {
  return <p>Endereço: {useLocation().pathname}</p>;
}

function abrir(caminho: string, grupo: 'equipe' | 'indicadores') {
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <AbasDoGrupo grupo={grupo} />
              <Onde />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Telas da Gestão juntas em abas', () => {
  afterEach(cleanup);

  it('deve marcar a aba do endereço aberto e trocar de endereço ao mudar de aba', async () => {
    abrir('/perfis', 'equipe');
    expect(screen.getByRole('tab', { name: 'Perfis de acesso', selected: true })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Pessoas', 'Perfis de acesso', 'Atividade']);
    await userEvent.click(screen.getByRole('tab', { name: 'Atividade' }));
    expect(screen.getByText('Endereço: /atividade')).toBeInTheDocument();
  });

  it('deve manter Pessoas marcada no convite e juntar Painel e Relatórios em Indicadores', async () => {
    abrir('/funcionarios/convidar', 'equipe');
    expect(screen.getByRole('tab', { name: 'Pessoas', selected: true })).toBeInTheDocument();
    cleanup();
    abrir('/indicadores', 'indicadores');
    await userEvent.click(screen.getByRole('tab', { name: 'Relatórios' }));
    expect(screen.getByText('Endereço: /relatorios')).toBeInTheDocument();
  });
});
