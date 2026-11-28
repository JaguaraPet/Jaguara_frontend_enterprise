import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { TrocarSenha } from './TrocarSenha';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

function logado(id: string, email: string) {
  vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({ id, tipo: 'EMPRESA', perfil: 'Empresa', empresaId: 'e1', permissoes: [] });
  const pedidos: { caminho: string; corpo: string }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: Request) => {
      const caminho = new URL(entrada.url).pathname;
      pedidos.push({ caminho, corpo: entrada.method === 'POST' ? await entrada.text() : '' });
      if (caminho.endsWith('/conta')) return json({ id, tipo: 'EMPRESA', nome: 'Clínica Vida Animal', email, perfil: 'Empresa' });
      return new Response(null, { status: 204 });
    }),
  );
  return pedidos;
}

describe('Trocar a senha com a conta aberta', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deve enviar o link de troca para o e-mail da conta, sem pedir a senha na tela', async () => {
    const pedidos = logado('u-troca-1', 'contato@vidaanimal.com.br');
    render(<TrocarSenha />);
    expect(await screen.findByText('contato@vidaanimal.com.br')).toBeInTheDocument();
    expect(document.querySelector('input')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Enviar link para trocar a senha' }));
    expect(await screen.findByText('Confira seu e-mail')).toBeInTheDocument();
    const envio = pedidos.find((p) => p.caminho.endsWith('/auth/senha/recuperacao'));
    expect(JSON.parse(envio!.corpo)).toEqual({ email: 'contato@vidaanimal.com.br' });
  });

  it('deve explicar que a senha não muda na demonstração', async () => {
    const pedidos = logado('u-troca-2', 'empresa-ab12@demonstracao.invalid');
    render(<TrocarSenha />);
    expect(await screen.findByText(/Na demonstração a senha não muda/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(pedidos.some((p) => p.caminho.endsWith('/recuperacao'))).toBe(false);
  });
});
