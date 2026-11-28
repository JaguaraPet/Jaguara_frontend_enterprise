import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PetsDaTurma, TurmaDoPet } from './PetsDaTurma';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

function api() {
  const chamadas: { metodo: string; caminho: string; corpo: unknown }[] = [];
  let naTurma = [{ petId: 'p1', nome: 'Pipoca', desde: '2026-11-01T12:00:00Z' }];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: Request) => {
      const url = new URL(entrada.url);
      if (entrada.method === 'PUT') {
        const corpo = JSON.parse(await entrada.text()) as { recursoId: string | null };
        chamadas.push({ metodo: 'PUT', caminho: url.pathname, corpo });
        if (corpo.recursoId) naTurma = [...naTurma, { petId: 'p2', nome: 'Fred', desde: '2026-11-27T12:00:00Z' }];
        else naTurma = naTurma.filter((p) => !url.pathname.includes(`/pets/${p.petId}/`));
        return json({ turmaId: corpo.recursoId });
      }
      if (url.pathname.endsWith('/t1/pets')) return json(naTurma);
      if (url.pathname.endsWith('/pets-vinculados'))
        return json([
          { id: 'p1', nome: 'Pipoca', tutorNome: 'Ana' },
          { id: 'p2', nome: 'Fred', tutorNome: 'Diego' },
        ]);
      if (url.pathname.endsWith('/recursos'))
        return json([
          { id: 't1', nome: 'Turma dos pequenos', tipo: 'TURMA', capacidade: 8, ativo: true },
          { id: 's1', nome: 'Recepção', tipo: 'SALA', capacidade: 1, ativo: true },
        ]);
      return json([]);
    }),
  );
  return chamadas;
}

describe('Turmas da creche na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('deve listar os pets da turma, pôr outro pet e tirar um', async () => {
    const chamadas = api();
    render(
      <MemoryRouter>
        <PetsDaTurma empresaId="e1" recursoId="t1" capacidade={8} podeEditar />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('link', { name: 'Pipoca' })).toBeInTheDocument();
    expect(screen.getByText(/1 pet na turma · 8 vagas por dia/)).toBeInTheDocument();
    // Só aparecem para pôr os pets que ainda não estão na turma.
    expect(screen.queryByRole('option', { name: 'Pipoca (Ana)' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Pôr um pet na turma'), 'Fred (Diego)');
    await userEvent.click(screen.getByRole('button', { name: 'Pôr na turma' }));
    expect(await screen.findByText('Fred entrou na turma')).toBeInTheDocument();
    expect(chamadas[0]).toEqual({ metodo: 'PUT', caminho: '/v1/empresas/e1/pets/p2/turma', corpo: { recursoId: 't1' } });
    expect(await screen.findByRole('link', { name: 'Fred' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tirar Pipoca da turma' }));
    expect(await screen.findByText('Pipoca saiu da turma')).toBeInTheDocument();
    expect(chamadas[1]).toEqual({ metodo: 'PUT', caminho: '/v1/empresas/e1/pets/p1/turma', corpo: { recursoId: null } });
  });

  it('deve trocar a turma no perfil do pet, só entre as turmas da empresa', async () => {
    const chamadas = api();
    render(<TurmaDoPet empresaId="e1" petId="p2" petNome="Fred" podeEditar />);
    const escolha = await screen.findByLabelText('Turma de Fred');
    expect(screen.queryByRole('option', { name: 'Recepção' })).not.toBeInTheDocument();
    await userEvent.selectOptions(escolha, 'Turma dos pequenos');
    expect(chamadas[0]).toEqual({ metodo: 'PUT', caminho: '/v1/empresas/e1/pets/p2/turma', corpo: { recursoId: 't1' } });
  });
});
