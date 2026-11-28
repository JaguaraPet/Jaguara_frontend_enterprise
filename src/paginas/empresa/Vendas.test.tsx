import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Vendas } from './Vendas';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const racao = { id: 'pr1', nome: 'Ração 1 kg', categoria: 'ALIMENTACAO', preco: 50, ativo: true, disponivel: true, estoque: 10 };

describe('Venda no balcão', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deve cadastrar o cliente na hora e registrar a venda no nome dele', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes: ['pedido:gerenciar', 'pagamento:registrar', 'cliente:editar'],
    });
    const enviados: { caminho: string; corpo: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (r: Request) => {
        const caminho = new URL(r.url).pathname.replace('/v1', '');
        if (r.method === 'POST') {
          const corpo = JSON.parse(await r.text()) as Record<string, unknown>;
          enviados.push({ caminho, corpo });
          if (caminho.endsWith('/clientes')) return json({ id: 'c9', nome: 'Joana Lima', consentimento: 'PENDENTE' }, 201);
          return json({ id: 'pd1', codigo: 'P-1', status: 'ENTREGUE', itens: [], total: 50 }, 201);
        }
        if (caminho.endsWith('/produtos')) return json([racao]);
        return json([]);
      }),
    );
    render(<Vendas />);
    await userEvent.click(await screen.findByRole('button', { name: 'Venda no balcão' }));
    const janela = screen.getByRole('dialog', { name: 'Venda no balcão' });
    // Quem só passa pela loja continua podendo comprar sem cadastro.
    expect(within(janela).getByRole('option', { name: 'Sem cliente (só de passagem)' })).toBeInTheDocument();
    await userEvent.click(within(janela).getByRole('button', { name: 'Cadastrar cliente agora' }));
    await userEvent.type(within(janela).getByLabelText('Nome'), 'Joana Lima');
    await userEvent.type(within(janela).getByLabelText('E-mail'), 'joana@exemplo.com');
    await userEvent.click(within(janela).getByRole('button', { name: 'Cadastrar e usar nesta venda' }));
    expect(await within(janela).findByText('Joana Lima cadastrado. O termo de consentimento foi para o e-mail.')).toBeInTheDocument();
    expect(within(janela).getByLabelText('Cliente (opcional)')).toHaveValue('c9');
    expect(enviados[0]).toEqual({
      caminho: '/empresas/e1/clientes',
      corpo: { nome: 'Joana Lima', email: 'joana@exemplo.com', meioConsentimento: 'LINK_DIGITAL' },
    });

    await userEvent.click(within(janela).getByRole('button', { name: 'Mais Ração 1 kg' }));
    await userEvent.click(within(janela).getByRole('button', { name: /Registrar venda/ }));
    expect(enviados[1]).toEqual({ caminho: '/pedidos/balcao', corpo: { itens: [{ produtoId: 'pr1', quantidade: 1 }], clienteId: 'c9' } });
  });
});
