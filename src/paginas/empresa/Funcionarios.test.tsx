import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { ConvidarFuncionario } from './ConvidarFuncionario';
import { Funcionarios } from './Funcionarios';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(status === 204 ? null : JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

const perfis = [
  { id: 'p1', nome: 'Atendente', descricao: 'Recepção', permissoes: ['agenda:ler'] },
  { id: 'p2', nome: 'Profissional', permissoes: ['atendimento:editar'] },
];

function abrirEquipe() {
  render(
    <MemoryRouter initialEntries={['/funcionarios']}>
      <Routes>
        <Route path="/funcionarios" element={<Funcionarios />} />
        <Route path="/funcionarios/convidar" element={<ConvidarFuncionario />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('UC-19 · Funcionários na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function entrar(permissoes = ['funcionario:ler', 'funcionario:editar']) {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes,
    });
  }

  it('CT-19-01: deve convidar o funcionário com o perfil escolhido', async () => {
    entrar();
    const equipe: unknown[] = [];
    let enviado: unknown;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/perfis')) return json(perfis);
        if (entrada.method === 'POST') {
          enviado = JSON.parse(await entrada.text());
          const novo = { id: 'f1', nome: 'Rafa', email: 'rafa@exemplo.com', perfil: 'Atendente', perfilId: 'p1', ativo: true, pendente: true };
          equipe.push(novo);
          return json(novo, 201);
        }
        return json(equipe);
      }),
    );
    abrirEquipe();
    expect(await screen.findByText('Nenhum funcionário cadastrado')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Convidar funcionário' }));
    await userEvent.type(await screen.findByLabelText('Nome'), 'Rafa');
    await screen.findByRole('option', { name: /Atendente/ });
    await userEvent.type(screen.getByLabelText('CPF'), '529.982.247-25');
    await userEvent.type(screen.getByLabelText('E-mail'), 'rafa@exemplo.com');
    await userEvent.selectOptions(screen.getByLabelText('Perfil de acesso'), 'p1');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar convite' }));
    expect(await screen.findByText('Convite enviado para rafa@exemplo.com')).toBeInTheDocument();
    expect(enviado).toEqual({ nome: 'Rafa', cpf: '52998224725', email: 'rafa@exemplo.com', perfilId: 'p1' });
    const tabela = await screen.findByRole('table');
    expect(within(tabela).getByText('Convite enviado')).toBeInTheDocument();
  });

  it('CT-19-02: deve trocar o perfil e desligar com confirmação', async () => {
    entrar();
    const rafa = { id: 'f1', nome: 'Rafa', email: 'rafa@exemplo.com', perfil: 'Atendente', perfilId: 'p1', ativo: true, pendente: false };
    const pedidos: { metodo: string; corpo?: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/perfis')) return json(perfis);
        if (entrada.method === 'PATCH') {
          pedidos.push({ metodo: 'PATCH', corpo: JSON.parse(await entrada.text()) });
          rafa.perfilId = 'p2';
          rafa.perfil = 'Profissional';
          return json(rafa);
        }
        if (entrada.method === 'DELETE') {
          pedidos.push({ metodo: 'DELETE' });
          rafa.ativo = false;
          return json(null, 204);
        }
        return json([rafa]);
      }),
    );
    abrirEquipe();
    await userEvent.selectOptions(await screen.findByLabelText('Perfil de Rafa'), 'p2');
    expect(await screen.findByText('Perfil de Rafa alterado')).toBeInTheDocument();
    expect(pedidos[0]).toEqual({ metodo: 'PATCH', corpo: { perfilId: 'p2' } });

    await userEvent.click(screen.getByRole('button', { name: 'Desligar Rafa' }));
    const janela = await screen.findByRole('dialog');
    expect(within(janela).getByText('Desligar Rafa?')).toBeInTheDocument();
    await userEvent.click(within(janela).getByRole('button', { name: 'Confirmar desligamento' }));
    expect(await screen.findByText('Rafa foi desligado')).toBeInTheDocument();
    expect(await screen.findByText('Desligado')).toBeInTheDocument();
  });

  it('CT-19-03: deve corrigir nome e cargo numa janela, sem mexer no perfil', async () => {
    entrar();
    const rafa = { id: 'f1', nome: 'Rafa', email: 'rafa@exemplo.com', cargo: '', perfil: 'Atendente', perfilId: 'p1', ativo: true, pendente: false };
    let corpo: unknown;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/perfis')) return json(perfis);
        if (entrada.method === 'PATCH') {
          corpo = JSON.parse(await entrada.text());
          Object.assign(rafa, corpo);
          return json(rafa);
        }
        return json([rafa]);
      }),
    );
    abrirEquipe();
    await userEvent.click(await screen.findByRole('button', { name: 'Alterar Rafa' }));
    const janela = screen.getByRole('dialog');
    const nome = within(janela).getByLabelText('Nome');
    await userEvent.clear(nome);
    await userEvent.type(nome, 'Rafael Souza');
    await userEvent.type(within(janela).getByLabelText('Cargo (opcional)'), 'Tosador');
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Dados de Rafael Souza alterados')).toBeInTheDocument();
    expect(corpo).toEqual({ nome: 'Rafael Souza', cargo: 'Tosador' });
    expect(await screen.findByText('Tosador')).toBeInTheDocument();
  });

  it('deve só listar a equipe para quem não pode editar', async () => {
    entrar(['funcionario:ler']);
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) =>
        new URL(entrada.url).pathname.endsWith('/perfis')
          ? json(perfis)
          : json([{ id: 'f1', nome: 'Rafa', email: 'rafa@exemplo.com', perfil: 'Atendente', perfilId: 'p1', ativo: true, pendente: false }]),
      ),
    );
    abrirEquipe();
    expect(await screen.findByText('Atendente')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar convite' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Desligar Rafa' })).not.toBeInTheDocument();
  });
});
