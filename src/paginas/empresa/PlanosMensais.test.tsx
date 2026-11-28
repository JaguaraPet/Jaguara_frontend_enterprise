import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlanosMensais } from './PlanosMensais';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const banho = { id: 's1', empresaId: 'e1', nome: 'Banho', descricao: 'Banho', categoria: 'BANHO_TOSA', preco: 60, duracaoMinutos: 60, cobranca: 'POR_ATENDIMENTO', ativo: true, recursosExigidos: [] };

describe('UC-64 · Planos mensais na Enterprise', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('deve criar o plano numa janela, com o que ele cobre por mês', async () => {
    const corpos: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (r: Request) => {
        if (r.method === 'POST') {
          corpos.push(await r.json());
          return json({}, 201);
        }
        return json(
          corpos.length
            ? [{ id: 'p1', empresaId: 'e1', nome: 'Banho semanal', valorMensal: 200, ativo: true, cobrancaAutomatica: true, assinantes: 0, itens: [{ servicoId: 's1', servico: 'Banho', quantidadeMes: 4 }] }]
            : [],
        );
      }),
    );
    const { rerender } = render(<PlanosMensais empresaId="e1" servicos={[banho as never]} podeEditar />);
    expect(await screen.findByText('Nenhum plano mensal')).toBeInTheDocument();
    // O botão "Novo plano mensal" fica no topo da tela do Catálogo, como nas outras abas.
    rerender(<PlanosMensais empresaId="e1" servicos={[banho as never]} podeEditar pedidoNovo={1} />);
    expect(screen.getByRole('dialog', { name: 'Novo plano mensal' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nome do plano'), 'Banho semanal');
    await userEvent.type(screen.getByLabelText('Valor por mês (R$)'), '200');
    await userEvent.selectOptions(screen.getByLabelText('Serviço'), 's1');
    await userEvent.click(screen.getByRole('button', { name: 'Criar plano' }));
    expect(corpos).toEqual([{ nome: 'Banho semanal', valorMensal: 200, ativo: true, itens: [{ servicoId: 's1', quantidadeMes: 4 }] }]);
    // Em linhas, como as outras abas do Catálogo.
    expect(await screen.findByRole('cell', { name: '4× Banho' })).toBeInTheDocument();
  });

  it('não deve deixar criar nem alterar sem a permissão de preços', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json([])));
    render(<PlanosMensais empresaId="e1" servicos={[banho as never]} podeEditar={false} />);
    expect(await screen.findByText('Nenhum plano mensal')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Novo plano mensal' })).not.toBeInTheDocument();
  });

  it('deve buscar e filtrar os planos pelo serviço que cobrem e pela situação', async () => {
    const planos = [
      { id: 'p1', empresaId: 'e1', nome: 'Banho semanal', valorMensal: 200, ativo: true, assinantes: 2, itens: [{ servicoId: 's1', servico: 'Banho', quantidadeMes: 4 }] },
      { id: 'p2', empresaId: 'e1', nome: 'Consulta todo mês', valorMensal: 150, ativo: false, assinantes: 0, itens: [{ servicoId: 's2', servico: 'Consulta', quantidadeMes: 1 }] },
    ];
    vi.stubGlobal('fetch', vi.fn(() => json(planos)));
    let filtro = { busca: '', grupo: '', situacao: '' as const } as import('./filtroCatalogo').FiltroCatalogo;
    const aoMudar = vi.fn((f: typeof filtro) => {
      filtro = f;
    });
    const tela = () => <PlanosMensais empresaId="e1" servicos={[banho as never]} podeEditar filtro={filtro} aoMudarFiltro={aoMudar} />;
    const { rerender } = render(tela());
    expect(await screen.findByRole('cell', { name: /Consulta todo mês/ })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Cobre o serviço'), 's1');
    rerender(tela());
    expect(screen.queryByRole('cell', { name: /Consulta todo mês/ })).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: /Banho semanal/ })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'inativos');
    rerender(tela());
    expect(screen.getByText('Nada encontrado com essa busca e esses filtros.')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Limpar filtros' })[0]);
    rerender(tela());
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });
});
