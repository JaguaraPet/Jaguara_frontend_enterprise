import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Pagamentos } from './Pagamentos';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const pagamento = (extra: object) => ({
  id: 'pg1',
  codigoTransacao: '1',
  valor: 60,
  dataHora: '2026-11-20T15:00:00Z',
  metodo: 'PIX',
  status: 'ACEITO',
  descricao: 'Banho',
  contraparte: 'Ana',
  pet: 'Thor',
  podeReembolsar: false,
  noLocal: false,
  temComprovante: false,
  ...extra,
});

const conta = {
  tipo: 'ATENDIMENTO',
  id: 'ag1',
  descricao: 'Consulta clínica',
  empresa: 'Clínica',
  empresaId: 'e1',
  cliente: 'Bruno',
  pet: 'Mel',
  data: '2026-11-24T13:00:00Z',
  total: 180,
  pago: 0,
  saldo: 180,
  situacao: 'A_PAGAR',
};

function entrar(permissoes = ['financeiro:ler', 'pagamento:registrar']) {
  vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
    id: 'e1',
    tipo: 'EMPRESA',
    perfil: 'Proprietário',
    empresaId: 'e1',
    permissoes,
  });
}

describe('UC-45 · Pagamentos na web', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('CT-45-01: deve listar os recebidos com o total e filtrar na hora, sem botão Filtrar', async () => {
    entrar();
    const consultas: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        const url = new URL(entrada.url);
        if (url.pathname.endsWith('/contas')) return json([]);
        if (url.pathname.endsWith('/recebimentos'))
          return json({ disponivel: true, simulado: true, conectada: false, taxaPercentual: 0, planosAutomaticos: 0 });
        consultas.push(url.search);
        return url.searchParams.get('status') === 'CANCELADO'
          ? json([])
          : json([
              pagamento({}),
              pagamento({ id: 'pg2', valor: 90, reembolso: { status: 'EM_ANALISE', motivo: 'Cancelado', dataSolicitacao: '' } }),
              pagamento({ id: 'pg3', status: 'PENDENTE', valor: 40 }),
            ]);
      }),
    );
    render(<Pagamentos />);
    expect(await screen.findByText(/150,00/)).toBeInTheDocument();
    expect(screen.getByText('2 pagamentos confirmados')).toBeInTheDocument();
    expect(screen.getByText('1 pedido de reembolso para analisar')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Filtrar' })).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'CANCELADO');
    expect(await screen.findByText('Nenhum pagamento encontrado para o filtro selecionado')).toBeInTheDocument();
    expect(consultas.at(-1)).toBe('?status=CANCELADO');
    await userEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(await screen.findByText(/150,00/)).toBeInTheDocument();
  });

  it('deve registrar o recebimento no local de uma conta a receber, com a justificativa', async () => {
    entrar();
    const enviados: { rota: string; corpo: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const url = new URL(entrada.url);
        if (entrada.method === 'POST') {
          enviados.push({ rota: url.pathname, corpo: await entrada.json() });
          return json({ id: 'pg9' }, 201);
        }
        if (url.pathname.endsWith('/contas')) return json(enviados.length ? [] : [conta]);
        if (url.pathname.endsWith('/recebimentos'))
          return json({ disponivel: true, simulado: true, conectada: false, taxaPercentual: 0, planosAutomaticos: 0 });
        return json([]);
      }),
    );
    render(<Pagamentos />);
    await userEvent.click(await screen.findByRole('tab', { name: 'A receber (1)' }));
    const linha = (await screen.findByText(/Bruno/)).closest('tr')!;
    await userEvent.click(within(linha).getByRole('button', { name: 'Recebi no local' }));

    // Sem comprovante, a justificativa é obrigatória.
    await userEvent.click(screen.getByRole('button', { name: 'Registrar recebimento' }));
    expect(await screen.findByText(/Sem comprovante, conte por que/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Dinheiro'));
    await userEvent.type(screen.getByLabelText(/Justificativa/), 'Pagou em dinheiro, sem recibo.');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar recebimento' }));

    expect(await screen.findByText('Recebimento de R$ 180,00 registrado')).toBeInTheDocument();
    expect(enviados[0]).toEqual({
      rota: '/v1/pagamentos/no-local',
      corpo: { agendamentoId: 'ag1', valor: 180, metodo: 'DINHEIRO', justificativa: 'Pagou em dinheiro, sem recibo.' },
    });
    expect(await screen.findByText('Nada a receber: tudo pago')).toBeInTheDocument();
  });

  it('deve esconder o "Recebi no local" de quem não tem a permissão', async () => {
    entrar(['financeiro:ler']);
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        const url = new URL(entrada.url);
        if (url.pathname.endsWith('/contas')) return json([conta]);
        return json([]);
      }),
    );
    render(<Pagamentos />);
    await userEvent.click(await screen.findByRole('tab', { name: 'A receber (1)' }));
    expect(await screen.findByText(/Bruno/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Recebi no local' })).not.toBeInTheDocument();
  });
});
