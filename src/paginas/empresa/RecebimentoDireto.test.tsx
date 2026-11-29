import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { RecebimentoDireto } from './RecebimentoDireto';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const dona = () =>
  vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
    id: 'e1',
    tipo: 'EMPRESA',
    perfil: 'Proprietário',
    empresaId: 'e1',
    permissoes: ['financeiro:ler', 'financeiro:configurar'],
  });

describe('Recebimento pelo Mercado Pago na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deve levar a empresa à autorização do Mercado Pago', async () => {
    dona();
    const ir = vi.fn();
    vi.stubGlobal('location', { ...window.location, search: '', assign: ir });
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) =>
        entrada.method === 'POST'
          ? json({ urlAutorizacao: 'https://auth.mercadopago.com/authorization?state=x' }, 201)
          : json({ disponivel: true, simulado: false, conectada: false, taxaPercentual: 2.5, planosAutomaticos: 0 }),
      ),
    );
    render(<RecebimentoDireto />);
    expect(await screen.findByText(/os tutores pagam no local/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Conectar o Mercado Pago' }));
    // Para onde vai o dinheiro: o código do aplicativo autenticador na hora.
    await userEvent.type(await screen.findByLabelText('Código do aplicativo autenticador'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await vi.waitFor(() => expect(ir).toHaveBeenCalledWith('https://auth.mercadopago.com/authorization?state=x'));
    const post = (fetch as unknown as { mock: { calls: [Request][] } }).mock.calls.map(([r]) => r).find((r) => r.method === 'POST')!;
    expect(post.headers.get('x-codigo-2fa')).toBe('123456');
  });

  it('deve trocar de conta avisando os planos com cobrança automática', async () => {
    dona();
    const ir = vi.fn();
    vi.stubGlobal('location', { ...window.location, search: '', assign: ir });
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) =>
        entrada.method === 'POST'
          ? json({ urlAutorizacao: 'https://auth.mercadopago.com/authorization?state=y' }, 201)
          : json({
              disponivel: true,
              simulado: false,
              conectada: true,
              contaGatewayId: '42',
              taxaPercentual: 0,
              planosAutomaticos: 3,
            }),
      ),
    );
    render(<RecebimentoDireto />);
    await userEvent.click(await screen.findByRole('button', { name: 'Trocar de conta' }));
    expect(await screen.findByText(/3 planos com cobrança automática passam a ser pago mês a mês/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Código do aplicativo autenticador'), '654321');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar na outra conta' }));
    await vi.waitFor(() => expect(ir).toHaveBeenCalledWith('https://auth.mercadopago.com/authorization?state=y'));
  });

  it('não deve mostrar os botões a quem não pode configurar recebimentos', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'f1',
      tipo: 'FUNCIONARIO',
      perfil: 'Administrador',
      empresaId: 'e1',
      permissoes: ['financeiro:ler', 'empresa:editar'],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(() => json({ disponivel: true, simulado: false, conectada: false, taxaPercentual: 0, planosAutomaticos: 0 })),
    );
    render(<RecebimentoDireto />);
    expect(await screen.findByText(/os tutores pagam no local/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Conectar o Mercado Pago' })).not.toBeInTheDocument();
  });

  it('deve avisar que o pagamento é simulado, sem botão de conectar', async () => {
    dona();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => json({ disponivel: true, simulado: true, conectada: false, taxaPercentual: 0, planosAutomaticos: 0 })),
    );
    render(<RecebimentoDireto />);
    expect(await screen.findByText(/Pagamento simulado/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Conectar o Mercado Pago' })).not.toBeInTheDocument();
  });
});
