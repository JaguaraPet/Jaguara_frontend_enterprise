import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Agenda } from './Agenda';
import { diasDaSemana, inicioDaSemana, rotuloSemana, somarDias } from './semana';

const json = (corpo: unknown) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json' } }));

describe('UC-24 · Agenda semanal na web', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deve calcular a semana de segunda a domingo', () => {
    // 19/11/2026 é uma quinta-feira.
    expect(inicioDaSemana(new Date(2026, 10, 19, 15))).toBe('2026-11-16');
    expect(inicioDaSemana(new Date(2026, 10, 22, 9))).toBe('2026-11-16');
    expect(diasDaSemana('2026-11-16')).toHaveLength(7);
    expect(diasDaSemana('2026-11-30').at(-1)).toBe('2026-12-06');
    expect(somarDias('2026-11-16', -7)).toBe('2026-11-09');
    expect(rotuloSemana('2026-11-16')).toMatch(/^16 a 22 de nov/);
  });

  it('deve mostrar os agendamentos no dia certo, filtrar e trocar de semana', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes: ['agenda:ler'],
    });
    const consultas: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        const url = new URL(entrada.url);
        if (url.pathname.endsWith('/funcionarios')) return json([{ id: 'f1', nome: 'Dra. Júlia', ativo: true }]);
        if (url.pathname.endsWith('/recursos')) return json([{ id: 'r1', nome: 'Sala 1', ativo: true }]);
        if (url.pathname.endsWith('/horarios-atuacao')) return json([{ id: 'h1' }]);
        consultas.push(url.search);
        return json({
          agendamentos: [
            {
              id: 'a1',
              dataHoraInicio: new Date(2026, 10, 18, 9).toISOString(),
              dataHoraFim: new Date(2026, 10, 18, 10).toISOString(),
              status: 'AGENDADO',
              servicoNome: 'Banho',
              petNome: 'Thor',
              profissionalNome: 'Dra. Júlia',
              confirmadoEm: '2026-11-17T12:00:00Z',
            },
          ],
          solicitacoesPendentes: [{ id: 's1' }],
        });
      }),
    );
    render(
      <MemoryRouter>
        <Agenda hoje={new Date(2026, 10, 19, 15)} />
      </MemoryRouter>,
    );
    const quarta = await screen.findByRole('region', { name: /qua/i });
    expect(within(quarta).getByText('Banho')).toBeInTheDocument();
    expect(within(quarta).getByText('Thor')).toBeInTheDocument();
    // UC-49: a confirmação de presença do tutor aparece também na Agenda.
    expect(within(quarta).getByText('Confirmado')).toBeInTheDocument();
    expect(screen.getByText('1 pedido de agendamento espera resposta')).toBeInTheDocument();
    expect(consultas[0]).toContain('semana=2026-11-16');

    // Visão Dia: uma linha por compromisso, com pet, serviço e quem atende.
    await userEvent.click(screen.getByRole('button', { name: 'Dia' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dia anterior' }));
    const linha = (await screen.findByRole('cell', { name: 'Banho' })).closest('tr')!;
    expect(within(linha).getByRole('button', { name: 'Thor' })).toBeInTheDocument();
    expect(within(linha).getByText('Confirmado')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Semana' }));

    await userEvent.selectOptions(await screen.findByLabelText('Profissional'), 'f1');
    expect(consultas.at(-1)).toContain('profissionalId=f1');
    await userEvent.click(screen.getByRole('button', { name: 'Próxima semana' }));
    expect(consultas.at(-1)).toContain('semana=2026-11-23');
  });

  it('deve abrir o agendamento, remarcar e cancelar com motivo (UC-24 FA3 e FA5)', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes: ['agenda:ler', 'agenda:editar'],
    });
    const enviados: { metodo: string; caminho: string; corpo: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const url = new URL(entrada.url);
        if (entrada.method !== 'GET') {
          enviados.push({ metodo: entrada.method, caminho: url.pathname, corpo: await entrada.clone().json() });
          if (entrada.method === 'POST') return new Response(null, { status: 204 });
          return json({ id: 'a1' });
        }
        if (url.pathname.endsWith('/funcionarios')) return json([{ id: 'f1', nome: 'Dra. Júlia', ativo: true }]);
        if (url.pathname.endsWith('/recursos')) return json([]);
        if (url.pathname.endsWith('/agendamentos/a1')) {
          return json({ id: 'a1', petNome: 'Thor', tutorNome: 'Ana Souza', alergias: ['Dipirona'] });
        }
        return json({
          agendamentos: [
            {
              id: 'a1',
              servicoId: 's1',
              petId: 'p1',
              profissionalId: 'f1',
              dataHoraInicio: new Date(2026, 10, 20, 9).toISOString(),
              dataHoraFim: new Date(2026, 10, 20, 10).toISOString(),
              status: 'AGENDADO',
              servicoNome: 'Banho',
              petNome: 'Thor',
              profissionalNome: 'Dra. Júlia',
              precoContratado: 60,
            },
          ],
          solicitacoesPendentes: [],
        });
      }),
    );
    render(
      <MemoryRouter>
        <Agenda hoje={new Date(2026, 10, 19, 15)} />
      </MemoryRouter>,
    );
    await userEvent.click(await screen.findByRole('button', { name: /Abrir Banho de Thor/ }));
    const janela = await screen.findByRole('dialog');
    expect(await within(janela).findByText('Ana Souza')).toBeInTheDocument();
    expect(within(janela).getByText('Dipirona')).toBeInTheDocument();
    expect(within(janela).getByText('Ainda não confirmada pelo tutor')).toBeInTheDocument();

    await userEvent.click(within(janela).getByRole('button', { name: 'Remarcar' }));
    const horario = screen.getByLabelText('Horário');
    await userEvent.clear(horario);
    await userEvent.type(horario, '14:00');
    await userEvent.click(screen.getByRole('button', { name: 'Remarcar' }));
    expect(await screen.findByText(/Agendamento remarcado para/)).toBeInTheDocument();
    const remarcacao = enviados.find((e) => e.metodo === 'PATCH');
    expect(remarcacao?.caminho).toMatch(/\/agendamentos\/a1$/);
    expect(remarcacao?.corpo).toMatchObject({
      dataHoraInicio: new Date(2026, 10, 20, 14).toISOString(),
      dataHoraFim: new Date(2026, 10, 20, 15).toISOString(),
      profissionalId: 'f1',
    });

    await userEvent.click(await screen.findByRole('button', { name: /Abrir Banho de Thor/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar agendamento' }));
    await userEvent.type(screen.getByLabelText(/Motivo/), 'Profissional doente');
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar agendamento' }));
    expect(await screen.findByText(/Agendamento cancelado/)).toBeInTheDocument();
    expect(enviados.find((e) => e.metodo === 'POST')).toEqual({
      metodo: 'POST',
      caminho: expect.stringMatching(/\/agendamentos\/a1\/cancelamento$/),
      corpo: { motivo: 'Profissional doente' },
    });
  });

  it('não deve oferecer remarcar nem cancelar a quem só lê a agenda', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'f9',
      tipo: 'FUNCIONARIO',
      perfil: 'Recepção',
      empresaId: 'e1',
      permissoes: ['agenda:ler'],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        const url = new URL(entrada.url);
        if (url.pathname.endsWith('/funcionarios') || url.pathname.endsWith('/recursos')) return json([]);
        if (url.pathname.endsWith('/agendamentos/a1')) return json({ id: 'a1', tutorNome: 'Ana', alergias: [] });
        return json({
          agendamentos: [
            {
              id: 'a1',
              dataHoraInicio: new Date(2026, 10, 20, 9).toISOString(),
              dataHoraFim: new Date(2026, 10, 20, 10).toISOString(),
              status: 'AGENDADO',
              servicoNome: 'Banho',
              petNome: 'Thor',
            },
          ],
          solicitacoesPendentes: [],
        });
      }),
    );
    render(
      <MemoryRouter>
        <Agenda hoje={new Date(2026, 10, 19, 15)} />
      </MemoryRouter>,
    );
    await userEvent.click(await screen.findByRole('button', { name: /Abrir Banho de Thor/ }));
    const janela = await screen.findByRole('dialog');
    expect(within(janela).queryByRole('button', { name: 'Remarcar' })).not.toBeInTheDocument();
    expect(within(janela).queryByRole('button', { name: 'Cancelar agendamento' })).not.toBeInTheDocument();
  });

  it('UC-24 FA14: deve avisar quando não há horário de atuação e levar ao cadastro', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes: ['agenda:ler', 'recurso:editar'],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        const url = new URL(entrada.url);
        if (url.pathname.endsWith('/funcionarios') || url.pathname.endsWith('/recursos')) return json([]);
        if (url.pathname.endsWith('/horarios-atuacao')) return json([]);
        return json({ agendamentos: [], solicitacoesPendentes: [] });
      }),
    );
    render(
      <MemoryRouter>
        <Agenda hoje={new Date(2026, 10, 19, 15)} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Nenhum horário de atuação cadastrado.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cadastrar horários' })).toHaveAttribute('href', '/horarios');
  });
});
