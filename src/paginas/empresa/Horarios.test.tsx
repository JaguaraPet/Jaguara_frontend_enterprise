import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Horarios } from './Horarios';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(status === 204 ? null : JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

describe('UC-24 · Horários de atuação na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('CT-24-01: deve cadastrar o horário do profissional e recusar sobreposição', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes: ['agenda:ler', 'recurso:editar'],
    });
    const horarios = [{ id: 'h1', diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '12:00', funcionarioId: 'f1' }];
    const enviados: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/funcionarios')) return json([{ id: 'f1', nome: 'Dra. Júlia', ativo: true }]);
        if (caminho.endsWith('/recursos')) return json([{ id: 'r1', nome: 'Sala 1', tipo: 'SALA', ativo: true }]);
        if (entrada.method === 'POST') {
          const corpo = JSON.parse(await entrada.text()) as { horaInicio: string };
          enviados.push(corpo);
          if (corpo.horaInicio === '09:00') {
            return json({ title: 'Horário sobreposto', detail: 'Já existe um horário nesse intervalo.' }, 409);
          }
          horarios.push({ id: 'h2', diaSemana: 'TERCA', horaInicio: '13:00', horaFim: '18:00', funcionarioId: 'f1' });
          return json(horarios[1], 201);
        }
        return json(horarios);
      }),
    );
    render(<Horarios />);
    expect(await screen.findByText('08:00 às 12:00')).toBeInTheDocument();
    expect(screen.getByLabelText('Profissional ou recurso')).toHaveValue('f:f1');

    await userEvent.selectOptions(screen.getByLabelText('Dia'), 'TERCA');
    await userEvent.clear(screen.getByLabelText('Início'));
    await userEvent.type(screen.getByLabelText('Início'), '13:00');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByText('13:00 às 18:00')).toBeInTheDocument();
    expect(enviados[0]).toEqual({ diaSemana: 'TERCA', horaInicio: '13:00', horaFim: '18:00', funcionarioId: 'f1' });

    await userEvent.selectOptions(screen.getByLabelText('Dia'), 'SEGUNDA');
    await userEvent.clear(screen.getByLabelText('Início'));
    await userEvent.type(screen.getByLabelText('Início'), '09:00');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByText('Horário não salvo')).toBeInTheDocument();
    expect(screen.getByText('Já existe um horário nesse intervalo.')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Profissional ou recurso'), 'r:r1');
    expect(screen.queryByText('08:00 às 12:00')).not.toBeInTheDocument();
  });

  it('UC-24 FA8 e FA9: deve alterar o horário e remover só depois de confirmar, avisando os agendamentos', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes: ['agenda:ler', 'recurso:editar'],
    });
    const horarios = [{ id: 'h1', diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '12:00', funcionarioId: 'f1' }];
    const pedidos: { metodo: string; corpo?: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/funcionarios')) return json([{ id: 'f1', nome: 'Dra. Júlia', ativo: true }]);
        if (caminho.endsWith('/recursos')) return json([]);
        if (caminho.endsWith('/h1/agendamentos')) return json({ agendamentosFuturos: 3 });
        if (entrada.method === 'PATCH') {
          const corpo = JSON.parse(await entrada.text()) as { horaInicio: string; horaFim: string };
          pedidos.push({ metodo: 'PATCH', corpo });
          Object.assign(horarios[0], corpo);
          return json(horarios[0]);
        }
        if (entrada.method === 'DELETE') {
          pedidos.push({ metodo: 'DELETE' });
          horarios.length = 0;
          return json(null, 204);
        }
        return json(horarios);
      }),
    );
    render(<Horarios />);
    await userEvent.click(await screen.findByRole('button', { name: 'Alterar Segunda 08:00 às 12:00' }));
    const janela = screen.getByRole('dialog');
    expect(await within(janela).findByText(/3 agendamentos futuros caem neste horário/)).toBeInTheDocument();
    const fim = within(janela).getByLabelText('Fim');
    await userEvent.clear(fim);
    await userEvent.type(fim, '13:00');
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Horário alterado para Segunda, 08:00 às 13:00')).toBeInTheDocument();
    expect(pedidos[0]).toEqual({ metodo: 'PATCH', corpo: { diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '13:00' } });

    await userEvent.click(await screen.findByRole('button', { name: 'Remover Segunda 08:00 às 13:00' }));
    expect(pedidos).toHaveLength(1);
    expect(await screen.findByText(/3 agendamentos futuros/)).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remover' }));
    expect(await screen.findByText('Horário removido')).toBeInTheDocument();
    expect(pedidos[1]).toEqual({ metodo: 'DELETE' });
  });

  it('deve só mostrar os horários para quem não pode editar', async () => {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'f2',
      tipo: 'FUNCIONARIO',
      perfil: 'Atendente',
      empresaId: 'e1',
      permissoes: ['agenda:ler'],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/funcionarios')) return json([{ id: 'f1', nome: 'Dra. Júlia', ativo: true }]);
        if (caminho.endsWith('/recursos')) return json([]);
        return json([{ id: 'h1', diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '12:00', funcionarioId: 'f1' }]);
      }),
    );
    render(<Horarios />);
    expect(await screen.findByText('08:00 às 12:00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Adicionar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remover/ })).not.toBeInTheDocument();
  });
});
