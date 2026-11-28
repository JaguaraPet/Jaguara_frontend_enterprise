import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Suporte } from './Suporte';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const chamado = {
  id: 'c1',
  protocolo: 'SUP-20261125-AB12C',
  titulo: 'Relatório não abre',
  descricao: 'O relatório de novembro fica em branco.',
  status: 'AGUARDANDO_INFORMACAO',
  dataAbertura: '2026-11-25T12:00:00Z',
  respostaSuporte: 'Qual navegador você usa?',
};

describe('UC-26 · Ajuda e suporte na Enterprise', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('deve mostrar a pergunta do suporte e enviar a resposta', async () => {
    const corpos: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => {
        if (req.method === 'POST') {
          corpos.push(await req.json());
          return json({ ...chamado, status: 'EM_ANALISE' });
        }
        return json([chamado]);
      }),
    );
    render(<Suporte />);
    expect(await screen.findByText('Esperando sua resposta')).toBeInTheDocument();
    expect(screen.getByText('Qual navegador você usa?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Responder ao suporte' }));
    await userEvent.type(screen.getByLabelText('Sua resposta'), 'Uso o Chrome.');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar resposta' }));
    expect(corpos).toEqual([{ mensagem: 'Uso o Chrome.' }]);
    expect(await screen.findByText('Resposta enviada. O chamado voltou para análise.')).toBeInTheDocument();
  });
});
