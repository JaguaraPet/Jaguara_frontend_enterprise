import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PetPerdido } from './PetPerdido';

const abrir = () =>
  render(
    <MemoryRouter initialEntries={['/perdido/abc123']}>
      <Routes>
        <Route path="/perdido/:codigo" element={<PetPerdido />} />
      </Routes>
    </MemoryRouter>,
  );

describe('Página do pet perdido', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('deve mostrar o cartaz com o local, o telefone e o WhatsApp', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              nome: 'Thor',
              especie: 'Cachorro',
              raca: 'Labrador',
              sexo: 'MACHO',
              cor: 'Caramelo',
              desde: '2026-11-20T15:00:00Z',
              local: 'Praça da Sé',
              telefone: '(11) 98888-0000',
              mensagem: 'Usa coleira azul.',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        ),
      ),
    );
    abrir();
    expect(await screen.findByRole('heading', { name: 'Thor' })).toBeInTheDocument();
    expect(screen.getByText('Procura-se: ele se perdeu')).toBeInTheDocument();
    expect(screen.getByText(/Praça da Sé, em 20 de novembro/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '(11) 98888-0000' })).toHaveAttribute('href', 'tel:+5511988880000');
    expect(screen.getByRole('link', { name: 'Avisar pelo WhatsApp' }).getAttribute('href')).toContain('wa.me/5511988880000');
  });

  it('deve avisar quando o pet já foi encontrado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify({ title: 'Não encontrado' }), { status: 404, headers: { 'Content-Type': 'application/problem+json' } })),
      ),
    );
    abrir();
    expect(await screen.findByText('Este aviso não está mais ativo')).toBeInTheDocument();
  });
});
