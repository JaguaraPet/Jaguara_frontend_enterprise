import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Inicio } from './Inicio';

describe('Site · página inicial', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('separa o app do tutor dos planos do Enterprise, com o preço atual e o preço por usuário', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            pantera: 9.9,
            planos: [
              { plano: 'ESSENCIAL', nome: 'Essencial', precoMensal: 60, usuarios: 3, descricao: '' },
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
        <Inicio />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('A vida do seu pet em um lugar só.');
    expect(screen.getByText('App do tutor', { selector: '.ini-planos__grupo' })).toBeInTheDocument();
    expect(screen.getByText('Jaguara Enterprise', { selector: '.ini-planos__grupo' })).toBeInTheDocument();

    const essencial = (await screen.findByRole('heading', { name: 'Essencial' })).closest('article')!;
    expect(await within(essencial).findByText(/cerca de R\$ 20,00 por usuário/)).toBeInTheDocument();
    const equipe = screen.getByRole('heading', { name: 'Equipe' }).closest('article')!;
    expect(within(equipe).getByText('Mais recomendado')).toBeInTheDocument();
    expect(within(equipe).getByText('Até 10 usuários')).toBeInTheDocument();
    const tutor = screen.getByRole('heading', { name: 'Tutor' }).closest('article')!;
    expect(await within(tutor).findByText(/R\$ 9,90\/mês/)).toBeInTheDocument();
  });

  it('troca a tela do Enterprise pelas bolinhas', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );
    const carrossel = screen.getByRole('region', { name: 'Telas do Jaguara Enterprise' });
    within(carrossel).getByRole('button', { name: 'Conversa com o tutor sem sair do sistema' }).click();
    expect(await within(carrossel).findByText('app.jaguarapet.com.br/chat')).toBeInTheDocument();
  });

  it('mostra os depoimentos dos tutores com a Aisla em destaque', () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );
    const secao = screen.getByRole('region', { name: 'Quem já usa' });
    const destaque = within(secao).getByText('Aisla Munakata').closest('figure')!;
    expect(destaque).toHaveClass('ini-depoimento--destaque');
    expect(within(secao).getAllByRole('figure')).toHaveLength(4);
  });
});
