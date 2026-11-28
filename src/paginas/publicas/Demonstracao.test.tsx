import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Demonstracao } from './Demonstracao';

function abrir(caminho: string) {
  const roteador = createMemoryRouter(
    [
      { path: '/demonstracao', element: <Demonstracao /> },
      { path: '/', element: <p>Hoje</p> },
    ],
    { initialEntries: [caminho] },
  );
  render(<RouterProvider router={roteador} />);
}

describe('Demonstração pela web', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('deve deixar a empresa escolher o tipo de estabelecimento', async () => {
    const entrar = vi.spyOn(sessao, 'entrarNaDemonstracao').mockResolvedValue({} as never);
    abrir('/demonstracao');
    expect(screen.getByRole('group', { name: 'Tipo de estabelecimento' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /Hotel/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Começar a demonstração' }));
    expect(entrar).toHaveBeenCalledWith('HOTEL_PET', false);
  });

  it('não deve pedir tipo de estabelecimento na demonstração do tutor, que vem com um de cada', async () => {
    const entrar = vi.spyOn(sessao, 'entrarNaDemonstracao').mockResolvedValue({} as never);
    abrir('/demonstracao?como=tutor&tipo=HOTEL_PET');
    expect(screen.queryByRole('group', { name: 'Tipo de estabelecimento' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Escolha o tipo de estabelecimento/)).not.toBeInTheDocument();
    expect(screen.getByText(/carteira de vacinas/, { selector: 'li' })).toBeInTheDocument();
    expect(screen.getByText(/uma creche e uma casa de cuidado/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Começar a demonstração' }));
    expect(entrar).toHaveBeenCalledWith('CLINICA_VETERINARIA', true);
  });
});
