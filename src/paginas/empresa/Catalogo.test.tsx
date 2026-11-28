import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Catalogo } from './Catalogo';
import { EditarRecurso } from './EditarRecurso';
import { EditarServico } from './EditarServico';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

function abrir(caminho = '/catalogo') {
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <Routes>
        <Route path="/catalogo" element={<Catalogo />} />
        <Route path="/catalogo/servicos/novo" element={<EditarServico />} />
        <Route path="/catalogo/servicos/:servicoId" element={<EditarServico />} />
        <Route path="/catalogo/recursos/novo" element={<EditarRecurso />} />
        <Route path="/catalogo/recursos/:recursoId" element={<EditarRecurso />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('UC-38 · Catálogo na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function entrar(permissoes = ['servico:ler', 'servico:editar', 'recurso:editar']) {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes,
    });
  }

  /** API em memória: serviços, recursos e horários, com a recusa de excluir o que tem agendamento. */
  function servidor(opcoes: { emUso?: boolean } = {}) {
    let servicos: Record<string, unknown>[] = [];
    let recursos: Record<string, unknown>[] = [];
    const pedidos: { rota: string; corpo: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname.replace('/v1', '');
        const texto = entrada.method === 'GET' || entrada.method === 'DELETE' ? '' : await entrada.text();
        const corpo = texto ? (JSON.parse(texto) as Record<string, unknown>) : undefined;
        pedidos.push({ rota: `${entrada.method} ${caminho}`, corpo });
        if (caminho.endsWith('/horarios-atuacao')) return json([]);
        if (entrada.method === 'GET') return json(caminho.endsWith('/recursos') ? recursos : servicos);
        if (entrada.method === 'DELETE') {
          if (opcoes.emUso) return json({ title: 'Este serviço tem agendamentos ou pedidos em aberto.' }, 409);
          const id = caminho.split('/').pop();
          servicos = servicos.filter((s) => s.id !== id);
          recursos = recursos.filter((r) => r.id !== id);
          return new Response(null, { status: 204 });
        }
        if (caminho.endsWith('/servicos')) {
          servicos.push({ id: 's1', ...corpo });
          return json(servicos[0], 201);
        }
        if (caminho.startsWith('/servicos/')) {
          Object.assign(servicos[0], corpo);
          return json(servicos[0]);
        }
        if (caminho.startsWith('/recursos/')) {
          Object.assign(recursos[0], corpo);
          return json(recursos[0]);
        }
        recursos.push({ id: 'r1', ...corpo });
        return json(recursos[0], 201);
      }),
    );
    return pedidos;
  }

  async function cadastrarBanho(preco = '60,00') {
    await userEvent.click(await screen.findByRole('link', { name: '+ Novo serviço' }));
    await userEvent.type(await screen.findByLabelText('Nome'), 'Banho');
    await userEvent.selectOptions(screen.getByLabelText('Categoria'), 'BANHO_TOSA');
    await userEvent.type(screen.getByLabelText('Preço (R$)'), preco);
    await userEvent.clear(screen.getByLabelText('Duração (minutos)'));
    await userEvent.type(screen.getByLabelText('Duração (minutos)'), '60');
    await userEvent.type(screen.getByLabelText('Descrição'), 'Banho com secagem');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar serviço' }));
  }

  it('CT-38-01: deve cadastrar o banho numa tela própria e voltar à lista com ele ativo', async () => {
    entrar();
    const pedidos = servidor();
    abrir();
    expect(await screen.findByText('Nenhum serviço no catálogo')).toBeInTheDocument();
    await cadastrarBanho();
    expect(await screen.findByText('Serviço Banho cadastrado')).toBeInTheDocument();
    expect(pedidos.find((p) => p.rota === 'POST /empresas/e1/servicos')?.corpo).toEqual({
      nome: 'Banho',
      descricao: 'Banho com secagem',
      categoria: 'BANHO_TOSA',
      preco: 60,
      duracaoMinutos: 60,
      ativo: true,
    });
    const linha = (await screen.findByText('Banho e tosa', { selector: 'td' })).closest('tr')!;
    expect(within(linha).getByText('Ativo')).toBeInTheDocument();
    expect(within(linha).getByText('60 min')).toBeInTheDocument();
  });

  it('CT-38-02: deve avisar que o preço novo não muda os agendamentos já marcados', async () => {
    entrar();
    servidor();
    abrir();
    await cadastrarBanho('60');
    await userEvent.click(await screen.findByRole('link', { name: 'Alterar Banho' }));
    const preco = await screen.findByLabelText('Preço (R$)');
    await userEvent.clear(preco);
    await userEvent.type(preco, '70');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alteração' }));
    expect(await screen.findByText(/mantêm o preço contratado/)).toBeInTheDocument();
  });

  it('CT-38-03: deve pedir confirmação para excluir e mostrar a recusa quando há agendamento (FA2 e FA3)', async () => {
    entrar();
    servidor({ emUso: true });
    abrir();
    await cadastrarBanho();
    await userEvent.click(await screen.findByRole('link', { name: 'Alterar Banho' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir serviço' }));
    expect(screen.getByRole('heading', { name: 'Excluir Banho?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('heading', { name: 'Excluir Banho?' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Excluir serviço' }));
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Este serviço tem agendamentos ou pedidos em aberto.')).toBeInTheDocument();
  });

  it('deve cadastrar a sala, abrir os horários dela e excluí-la depois de confirmar', async () => {
    entrar();
    const pedidos = servidor();
    abrir('/catalogo?aba=recursos');
    await userEvent.click(await screen.findByRole('link', { name: '+ Nova sala ou equipamento' }));
    await userEvent.type(await screen.findByLabelText('Nome'), 'Sala de banho');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar e definir horários' }));
    expect(await screen.findByText(/Agora defina os horários de disponibilidade/)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Horários de disponibilidade' })).toBeInTheDocument();
    expect(pedidos.find((p) => p.rota === 'POST /empresas/e1/recursos')?.corpo).toEqual({
      nome: 'Sala de banho',
      tipo: 'SALA',
      ativo: true,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Sala de banho' }));
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Exclusão feita: Sala de banho')).toBeInTheDocument();
    expect(pedidos.some((p) => p.rota === 'DELETE /recursos/r1')).toBe(true);
  });

  it('deve esconder o cadastro de quem só vê o catálogo', async () => {
    entrar(['servico:ler']);
    servidor();
    abrir('/catalogo?aba=recursos');
    expect(await screen.findByText('Nenhuma sala ou equipamento cadastrado')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '+ Nova sala ou equipamento' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '+ Novo serviço' })).not.toBeInTheDocument();
  });
});
