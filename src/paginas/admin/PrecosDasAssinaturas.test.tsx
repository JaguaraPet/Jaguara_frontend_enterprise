import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { doCampo, PrecosDasAssinaturas } from './PrecosDasAssinaturas';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const precos = (pantera: number) => ({
  pantera,
  planos: [
    { plano: 'ESSENCIAL', nome: 'Essencial', precoMensal: 59, usuarios: 3, descricao: '' },
    { plano: 'EQUIPE', nome: 'Equipe', precoMensal: 119, usuarios: 10, descricao: '' },
    { plano: 'CLINICA', nome: 'Clínica', precoMensal: 229, usuarios: 30, descricao: '' },
  ],
});

describe('Preços das assinaturas do Jaguara (administração)', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('entende o preço como a pessoa escreve', () => {
    expect(doCampo('14,90')).toBe(14.9);
    expect(doCampo('1.200,00')).toBe(1200);
    expect(doCampo('19.9')).toBe(19.9);
    expect(doCampo('R$ 24,90')).toBe(24.9);
    expect(doCampo('')).toBeNaN();
  });

  it('muda o preço do PANTERA com o código da verificação em duas etapas e manda só o que mudou', async () => {
    const pedidos: { metodo: string; codigo: string | null; corpo: string }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (r: Request) => {
        pedidos.push({ metodo: r.method, codigo: r.headers.get('x-codigo-2fa'), corpo: r.method === 'PUT' ? await r.text() : '' });
        return json(r.method === 'PUT' ? precos(19.9) : precos(14.9));
      }),
    );
    const aoSalvar = vi.fn();
    render(<PrecosDasAssinaturas aoSalvar={aoSalvar} />);
    const pantera = await screen.findByLabelText('PANTERA (tutor) (R$)');
    expect(pantera).toHaveValue('14,90');
    expect(screen.getByRole('button', { name: 'Salvar preços' })).toBeDisabled();
    await userEvent.clear(pantera);
    await userEvent.type(pantera, '19,90');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar preços' }));
    expect(await screen.findByText(/R\$\s*14,90 →/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Código do aplicativo autenticador'), '123456');
    const botoes = screen.getAllByRole('button', { name: 'Salvar preços' });
    await userEvent.click(botoes[botoes.length - 1]);
    expect(await screen.findByText('Preços salvos')).toBeInTheDocument();
    const put = pedidos.find((p) => p.metodo === 'PUT')!;
    expect(put.codigo).toBe('123456');
    expect(JSON.parse(put.corpo)).toEqual({ pantera: 19.9 });
    expect(aoSalvar).toHaveBeenCalled();
  });
});
