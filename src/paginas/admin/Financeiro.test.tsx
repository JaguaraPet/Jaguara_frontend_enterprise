import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecebimentosJaguara } from './RecebimentosJaguara';
import { Receita } from './Receita';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const configuracao = {
  origem: 'NENHUMA',
  simulado: true,
  temAccessToken: false,
  temWebhookSegredo: false,
  temClientSecret: false,
  taxaPlataforma: 0,
  assinaturasNaConta: { pantera: 0, enterprise: 0 },
  urlWebhook: 'https://api.jaguara/v1/webhooks/pagamentos',
};

describe('UC-65 · Financeiro do Jaguara na administração', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('deve mostrar a receita do mês, o modo simulado e as assinaturas', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        json({
          modo: 'SIMULADO',
          mes: '2026-11',
          pantera: { precoMensal: 14.9, ativos: 2, automaticos: 1, receitaMes: 29.8 },
          enterprise: {
            receitaMensalPrevista: 119,
            planos: [{ plano: 'EQUIPE', nome: 'Equipe', precoMensal: 119, ativas: 1, emTeste: 3, atrasadas: 0 }],
          },
          empresas: { recebidoPeloApp: 500, taxaPercentual: 0, taxaEstimada: 0 },
          assinaturas: [
            {
              tipo: 'PANTERA',
              id: 'a1',
              nome: 'Ana',
              email: 'ana@exemplo.com',
              plano: 'PANTERA',
              status: 'ATIVA',
              valorMensal: 14.9,
              renovacaoAutomatica: true,
              fimPeriodo: '2026-12-25',
              desde: '2026-11-25',
            },
          ],
        }),
      ),
    );
    render(
      <MemoryRouter>
        <Receita />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Pagamentos em modo simulado')).toBeInTheDocument();
    expect(screen.getByText('2 assinantes, 1 com renovação automática')).toBeInTheDocument();
    expect(screen.getByText(/Equipe \(R\$\s119,00\): 1 ativas, 3 em teste/)).toBeInTheDocument();
    expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument();
    expect(screen.getByText('Sim, no cartão')).toBeInTheDocument();
  });

  it('deve salvar a conta do Jaguara só com o código da verificação em duas etapas', async () => {
    const pedidos: Request[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((r: Request) => {
        pedidos.push(r);
        if (r.method === 'PUT')
          return json({ ...configuracao, origem: 'ADMINISTRACAO', simulado: false, temAccessToken: true, contaNome: 'JAGUARA' });
        return json(configuracao);
      }),
    );
    render(<RecebimentosJaguara />);
    expect(await screen.findByText('Nenhuma conta: pagamentos simulados')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Access Token'), 'APP_USR-123');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await userEvent.type(await screen.findByLabelText('Código do aplicativo autenticador'), '112233');
    const dialogo = screen.getByRole('dialog');
    await userEvent.click(dialogo.querySelector('button')!);
    expect(await screen.findByText('Conta JAGUARA salva')).toBeInTheDocument();
    const put = pedidos.find((p) => p.method === 'PUT')!;
    expect(put.headers.get('x-codigo-2fa')).toBe('112233');
    expect(await put.clone().json()).toMatchObject({ accessToken: 'APP_USR-123', taxaPlataforma: 0 });
  });
});
