import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TermoCliente } from './TermoCliente';

const termo = { titulo: 'Termo de consentimento', versao: '1.0', conteudo: 'Seus dados são usados para o atendimento.', dataVigencia: '2026-11-01' };

function abrir() {
  render(
    <MemoryRouter initialEntries={['/termo/abc']}>
      <Routes>
        <Route path="/termo/:token" element={<TermoCliente />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('UC-21 · Página pública do termo do cliente', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('CT-21-04: deve mostrar o termo e registrar o Concordo', async () => {
    let situacao = 'PENDENTE';
    const chamadas: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        chamadas.push(`${init?.method ?? 'GET'} ${url}`);
        if (init?.method === 'POST') {
          situacao = 'VIGENTE';
          return Promise.resolve(new Response(null, { status: 204 }));
        }
        return Promise.resolve(new Response(JSON.stringify({ empresa: 'Vida Animal', termo, situacao }), { status: 200 }));
      }),
    );
    abrir();
    expect(await screen.findByText('Seus dados são usados para o atendimento.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Concordo' }));
    expect(await screen.findByText('Consentimento registrado')).toBeInTheDocument();
    expect(chamadas.some((c) => c.startsWith('POST') && c.endsWith('/consentimentos-clientes/abc/aceite'))).toBe(true);
    expect(screen.getByRole('button', { name: 'Revogar consentimento' })).toBeInTheDocument();
  });

  it('deve avisar quando o link venceu', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 410 }))));
    abrir();
    expect(await screen.findByText('Este link venceu')).toBeInTheDocument();
  });
});
