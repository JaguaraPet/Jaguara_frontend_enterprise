import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { EstoqueDoProduto } from './EstoqueDoProduto';
import { resumoDaSemana, textoDaJanela } from './estadias';
import { EmJanela, ListaComJanela } from '../../layout/EmJanela';
import { HospedagemECreche } from './HospedagemECreche';
import { PetsDaTurma } from './PetsDaTurma';
import { RespostaReembolso } from './RespostaReembolso';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

function logado() {
  vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
    id: 'e1',
    tipo: 'EMPRESA',
    perfil: 'Proprietário',
    empresaId: 'e1',
    permissoes: ['servico:ler', 'servico:editar', 'recurso:editar', 'produto:editar', 'pagamento:registrar'],
  });
}

describe('Hospedagem e creche, estoque e reembolso na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deve descrever a entrada e a saída da diária e juntar os dias iguais da turma', () => {
    expect(textoDaJanela({ horaEntrada: '14:00', horaSaida: '12:00', categoria: 'HOSPEDAGEM', duracaoMinutos: 1440 })).toBe(
      'Entrada a partir das 14:00 · saída até as 12:00 do dia seguinte',
    );
    expect(textoDaJanela({ categoria: 'CRECHE', duracaoMinutos: 300 })).toMatch(/escolhe a hora de chegada.*5 h/);
    const dia = (diaSemana: string, horaInicio: string, horaFim: string) => ({ diaSemana, horaInicio, horaFim }) as never;
    expect(
      resumoDaSemana([
        dia('SEGUNDA', '07:00', '19:00'),
        dia('TERCA', '07:00', '19:00'),
        dia('QUARTA', '07:00', '19:00'),
        dia('SABADO', '08:00', '13:00'),
      ]),
    ).toBe('Seg a Qua 07:00–19:00 · Sáb 08:00–13:00');
  });

  it('deve mostrar diárias, turmas e baias em abas, com o passo a passo', async () => {
    logado();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const url = new URL(entrada.url);
        if (url.pathname.endsWith('/servicos'))
          return json([
            { id: 'd1', nome: 'Diária da creche', categoria: 'CRECHE', cobranca: 'POR_DIARIA', preco: 75, duracaoMinutos: 600, horaEntrada: '07:00', horaSaida: '19:00', ativo: true },
            { id: 'b1', nome: 'Banho', categoria: 'BANHO_TOSA', cobranca: 'POR_ATENDIMENTO', preco: 60, duracaoMinutos: 60, ativo: true },
          ]);
        if (url.pathname.endsWith('/recursos'))
          return json([
            { id: 't1', nome: 'Turma dos pequenos', tipo: 'TURMA', capacidade: 8, ativo: true },
            { id: 's1', nome: 'Box de banho', tipo: 'SALA', capacidade: 1, ativo: true },
          ]);
        if (url.pathname.endsWith('/horarios-atuacao'))
          return json([{ id: 'h1', diaSemana: 'SEGUNDA', horaInicio: '07:00', horaFim: '19:00', recursoId: 't1' }]);
        if (url.pathname.endsWith('/t1/pets')) return json([{ petId: 'p1', nome: 'Pipoca', desde: '2026-11-01T12:00:00Z' }]);
        return json([]);
      }),
    );
    render(
      <MemoryRouter initialEntries={['/estadias']}>
        <Routes>
          <Route path="/estadias" element={<HospedagemECreche />} />
        </Routes>
      </MemoryRouter>,
    );
    // Só as diárias: o banho fica no Catálogo.
    expect(await screen.findByText('Diária da creche')).toBeInTheDocument();
    expect(screen.queryByText('Banho')).not.toBeInTheDocument();
    expect(screen.getByText('Entrada a partir das 07:00 · saída até as 19:00 do mesmo dia')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /Turmas da creche \(1\)/ }));
    expect(await screen.findByText('1 pet · 8 vagas por dia')).toBeInTheDocument();
    expect(screen.getByText('Seg 07:00–19:00')).toBeInTheDocument();
    // A sala de banho não é baia nem turma.
    await userEvent.click(screen.getByRole('tab', { name: /Baias e quartos \(0\)/ }));
    expect(screen.getByText('Nenhuma baia ou quarto')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+ Nova baia ou quarto' })).toHaveAttribute('href', '/estadias/baias/nova');
  });

  it('cada passo leva a um lugar: o terceiro abre a turma já nos pets', async () => {
    logado();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const url = new URL(entrada.url);
        if (url.pathname.endsWith('/servicos'))
          return json([{ id: 'd1', nome: 'Diária da creche', categoria: 'CRECHE', cobranca: 'POR_DIARIA', preco: 75, duracaoMinutos: 600, ativo: true }]);
        if (url.pathname.endsWith('/recursos')) return json([{ id: 't1', nome: 'Turma dos pequenos', tipo: 'TURMA', capacidade: 8, ativo: true }]);
        return json([]);
      }),
    );
    function Turma() {
      return <p>Janela da turma</p>;
    }
    render(
      <MemoryRouter initialEntries={['/estadias']}>
        <Routes>
          <Route path="/estadias" element={<HospedagemECreche />} />
          <Route path="/estadias/turmas/:id" element={<Turma />} />
        </Routes>
      </MemoryRouter>,
    );
    const passo2 = await screen.findByRole('button', { name: /2\. Onde o pet fica/ });
    expect(screen.getByRole('button', { name: /1\. Diárias/ })).toHaveAttribute('aria-current', 'step');
    await userEvent.click(passo2);
    expect(screen.getByRole('tab', { name: /Turmas da creche/ })).toHaveAttribute('aria-selected', 'true');
    expect(passo2).toHaveAttribute('aria-current', 'step');
    await userEvent.click(screen.getByRole('button', { name: /Pôr pets na turma Turma dos pequenos/ }));
    expect(await screen.findByText('Janela da turma')).toBeInTheDocument();
  });

  it('pôr um pet na turma e fechar a janela: a turma já mostra o pet, sem recarregar a página', async () => {
    logado();
    const naTurma: { petId: string; nome: string; desde: string }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const url = new URL(entrada.url);
        if (entrada.method === 'PUT') {
          naTurma.push({ petId: 'p1', nome: 'Pipoca', desde: '2026-11-29T12:00:00Z' });
          return json({});
        }
        if (url.pathname.endsWith('/servicos'))
          return json([{ id: 'd1', nome: 'Diária da creche', categoria: 'CRECHE', cobranca: 'POR_DIARIA', preco: 75, duracaoMinutos: 600, ativo: true }]);
        if (url.pathname.endsWith('/recursos')) return json([{ id: 't1', nome: 'Turma do barulho', tipo: 'TURMA', capacidade: 4, ativo: true }]);
        if (url.pathname.endsWith('/t1/pets')) return json(naTurma);
        if (url.pathname.endsWith('/pets-vinculados')) return json([{ id: 'p1', nome: 'Pipoca' }]);
        return json([]);
      }),
    );
    render(
      <MemoryRouter initialEntries={['/estadias?aba=turmas']}>
        <Routes>
          <Route path="/estadias" element={<ListaComJanela><HospedagemECreche /></ListaComJanela>}>
            <Route
              path="turmas/:id"
              element={
                <EmJanela voltar="/estadias?aba=turmas" rotulo="Turma da creche">
                  <PetsDaTurma empresaId="e1" recursoId="t1" capacidade={4} podeEditar />
                </EmJanela>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('0 pets · 4 vagas por dia')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir Turma do barulho' }));
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Pôr um pet na turma' }), 'p1');
    await userEvent.click(screen.getByRole('button', { name: 'Pôr na turma' }));
    expect(await screen.findByText('Pipoca entrou na turma')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Fechar/ }));
    expect(await screen.findByText('1 pet · 4 vagas por dia')).toBeInTheDocument();
  });

  it('deve registrar a entrada no estoque e mostrar o histórico com quem fez', async () => {
    const chamadas: unknown[] = [];
    let saldo = 3;
    const estoque = () => ({
      produtoId: 'pr1',
      nome: 'Petisco',
      saldo,
      estoqueMinimo: 4,
      movimentos: [{ id: 'm1', tipo: 'VENDA', quantidade: -2, saldo: 3, motivo: 'Vendido no atendimento', quem: 'Júlia', criadoEm: '2026-11-26T15:00:00Z', agendamentoId: 'ag1' }],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        if (entrada.method === 'POST') {
          const corpo = JSON.parse(await entrada.text()) as { quantidade: number };
          chamadas.push(corpo);
          saldo += corpo.quantidade;
          return json(estoque(), 201);
        }
        return json(estoque());
      }),
    );
    const aoMudar = vi.fn();
    render(
      <MemoryRouter>
        <EstoqueDoProduto produtoId="pr1" nome="Petisco" aberto aoFechar={() => undefined} aoMudar={aoMudar} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Estoque baixo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ver atendimento' })).toHaveAttribute('href', '/agenda/ag1/atendimento');
    await userEvent.type(screen.getByLabelText('Quantas entraram'), '5');
    expect(screen.getByText('Fica com 8 unidades.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar entrada' }));
    expect(await screen.findByText('Entrada registrada: agora há 8 unidades')).toBeInTheDocument();
    expect(chamadas[0]).toEqual({ tipo: 'ENTRADA', quantidade: 5, motivo: 'Compra do fornecedor' });
    expect(aoMudar).toHaveBeenCalledWith(8);
    // Saída maior que o saldo nem chega a ser enviada.
    await userEvent.click(screen.getByRole('button', { name: 'Saída' }));
    await userEvent.type(screen.getByLabelText('Quantas saíram'), '20');
    expect(screen.getByText('Só há 8: a saída não pode ser maior.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar saída' })).toBeDisabled();
  });

  it('deve negar o reembolso só com a explicação e aprovar devolvendo o valor', async () => {
    logado();
    const corpos: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        corpos.push(JSON.parse(await entrada.text()));
        return json({}, 201);
      }),
    );
    const aoResponder = vi.fn();
    const pagamento = {
      id: 'pg1',
      codigoTransacao: '123',
      valor: 60,
      dataHora: '2026-11-20T12:00:00Z',
      metodo: 'PIX',
      status: 'ACEITO',
      descricao: 'Banho',
      contraparte: 'Ana',
      podeReembolsar: false,
      noLocal: false,
      temComprovante: false,
      reembolso: { status: 'EM_ANALISE', motivo: 'Não fui atendida', dataSolicitacao: '2026-11-21T12:00:00Z' },
      podeResponderReembolso: true,
    } as never;
    render(<RespostaReembolso pagamento={pagamento} aoFechar={() => undefined} aoResponder={aoResponder} />);
    const janela = screen.getByRole('dialog');
    expect(within(janela).getByText('Motivo do tutor: “Não fui atendida”')).toBeInTheDocument();
    await userEvent.click(within(janela).getByRole('radio', { name: 'Negar' }));
    expect(within(janela).getByRole('button', { name: 'Negar reembolso' })).toBeDisabled();
    await userEvent.click(within(janela).getByRole('radio', { name: 'Aprovar' }));
    await userEvent.click(within(janela).getByRole('button', { name: /^Aprovar e devolver R\$\s60,00$/ }));
    expect(corpos[0]).toEqual({ aprovar: true });
    expect(aoResponder).toHaveBeenCalledWith(expect.stringMatching(/^Reembolso aprovado: o Mercado Pago devolve R\$\s60,00 a Ana\.$/));
  });
});
