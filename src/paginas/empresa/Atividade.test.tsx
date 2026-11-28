import { MemoryRouter } from 'react-router';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Atividade } from './Atividade';

const json = (corpo: unknown) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json' } }));

describe('Atividade da equipe na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deve mostrar quem fez o quê e filtrar por pessoa', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Empresa',
      empresaId: 'e1',
      permissoes: ['funcionario:ler'],
    });
    const consultas: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        consultas.push(new URL(entrada.url).search);
        return json({
          itens: [
            { id: 'l1', dataHora: '2026-11-23T13:00:00Z', autorId: 'f1', autorNome: 'Paulo Lima', descricao: 'Registrou um atendimento' },
          ],
          pessoas: [{ id: 'f1', nome: 'Paulo Lima' }],
        });
      }),
    );
    render(
      <MemoryRouter>
        <Atividade  />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Registrou um atendimento')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Paulo Lima' })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Pessoa'), 'f1');
    expect(consultas.some((c) => c.includes('autorId=f1'))).toBe(true);
  });
});
