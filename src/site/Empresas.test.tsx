import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Empresas } from './Empresas';

describe('Site · planos do Enterprise', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('mostra o preço atual que a administração definiu', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            pantera: 14.9,
            planos: [
              { plano: 'ESSENCIAL', nome: 'Essencial', precoMensal: 49.9, usuarios: 3, descricao: '' },
              { plano: 'EQUIPE', nome: 'Equipe', precoMensal: 119, usuarios: 10, descricao: '' },
              { plano: 'CLINICA', nome: 'Clínica', precoMensal: 229, usuarios: 30, descricao: '' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    render(
      <MemoryRouter>
        <Empresas />
      </MemoryRouter>,
    );
    const essencial = (await screen.findByRole('heading', { name: 'Essencial' })).closest('article')!;
    expect(await within(essencial).findByText(/49,90/)).toBeInTheDocument();
    const equipe = screen.getByRole('heading', { name: 'Equipe' }).closest('article')!;
    expect(within(equipe).getByText(/119/)).toBeInTheDocument();
  });
});
