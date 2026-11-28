import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NovoPetCliente } from './NovoPetCliente';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const especies = [{ id: 'cao', nome: 'Cachorro', racas: [{ id: 'r1', nome: 'Labrador' }] }];

describe('Cadastro de pet pela tela de Pets', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('deve cadastrar tutor novo com o termo do balcão e o pet de uma vez', async () => {
    const pedidos: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        const url = new URL(entrada.url);
        pedidos.push(`${entrada.method} ${url.pathname}`);
        if (url.pathname.endsWith('/especies')) return json(especies);
        if (entrada.method === 'GET') return json([]);
        if (url.pathname.endsWith('/pets')) return json({ id: 'p1' }, 201);
        if (url.pathname.endsWith('/clientes'))
          return json({ id: 'c9', nome: 'Rita', consentimento: 'VIGENTE', urlEnvioTermo: 'https://s3/termo' }, 201);
        return json({}, 200);
      }),
    );
    const aoCadastrar = vi.fn();
    render(<NovoPetCliente empresaId="e1" aoCadastrar={aoCadastrar} aoErro={vi.fn()} aoCancelar={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Novo tutor' }));
    await userEvent.type(screen.getByLabelText('Nome do tutor'), 'Rita');
    await userEvent.type(screen.getByLabelText('Telefone'), '11988884400');
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }));
    await userEvent.upload(screen.getByLabelText(/Termo assinado/), new File(['x'], 'termo.pdf', { type: 'application/pdf' }));
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }));
    await userEvent.type(await screen.findByLabelText('Nome do pet'), 'Bidu');
    await userEvent.selectOptions(screen.getByLabelText('Raça'), 'r1');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar tutor e pet' }));
    await vi.waitFor(() => expect(aoCadastrar).toHaveBeenCalledWith('Rita e Bidu cadastrados'));
    expect(pedidos).toContain('POST /v1/empresas/e1/clientes/c9/pets');
  });

  it('deve pedir o termo antes de seguir quando o tutor assinou no balcão', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json([])));
    render(<NovoPetCliente empresaId="e1" aoCadastrar={vi.fn()} aoErro={vi.fn()} aoCancelar={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Novo tutor' }));
    await userEvent.type(screen.getByLabelText('Nome do tutor'), 'Rita');
    await userEvent.type(screen.getByLabelText('E-mail'), 'rita@exemplo.com');
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }));
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Anexe o termo');
  });
});
