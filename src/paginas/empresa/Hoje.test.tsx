import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Hoje } from './Hoje';

const json = (corpo: unknown) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json' } }));

const resumo = (agenda: unknown[]) => ({
  data: '2026-11-23',
  agenda,
  solicitacoes: {
    total: 1,
    itens: [
      {
        id: 's1',
        petNome: 'Thor',
        tutorNome: 'Ana Ribeiro',
        servicoNome: 'Banho',
        dataHoraDesejada: '2026-11-24T13:00:00Z',
        observacoes: null,
      },
    ],
  },
  cobrancas: null,
  vacinas: [
    {
      petId: 'p2',
      petNome: 'Luna',
      tutorNome: 'Bia Souza',
      tutorTelefone: '11988887777',
      vacina: 'V5 felina',
      proximaDose: '2026-11-30',
      atrasada: false,
    },
  ],
  semana: { faturamento: null, atendimentos: 0 },
});

describe('Tela Hoje da web', () => {
  beforeEach(() => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Empresa',
      empresaId: 'e1',
      permissoes: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('CT-48-01: deve mostrar a agenda, os pedidos e as vacinas do dia', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        json(
          resumo([
            {
              id: 'a1',
              inicio: '2026-11-23T13:00:00Z',
              fim: '2026-11-23T13:40:00Z',
              status: 'AGENDADO',
              servicoNome: 'Consulta clínica',
              petId: 'p1',
              petNome: 'Bento',
              especie: 'Cachorro',
              tutorNome: 'Marina Costa',
              profissionalId: null,
              profissionalNome: null,
              recursoNome: null,
              alergias: [],
              atendimentoId: null,
              atendimentoStatus: null,
              confirmado: true,
              situacaoPagamento: 'A_PAGAR',
            },
          ]),
        ),
      ),
    );
    render(
      <MemoryRouter>
        <Hoje />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Consulta clínica/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Pedidos (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Vacinas (1)' })).toBeInTheDocument();
  });

  it('CT-48-02: deve avisar o dia sem atendimentos e oferecer o atalho para agendar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => json(resumo([]))),
    );
    render(
      <MemoryRouter>
        <Hoje />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Nenhum atendimento marcado para hoje.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agendar um cliente' })).toHaveAttribute('href', '/agenda/novo');
  });
});
