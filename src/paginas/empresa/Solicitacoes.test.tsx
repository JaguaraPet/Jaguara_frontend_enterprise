import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { Solicitacoes } from './Solicitacoes';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(status === 204 ? null : JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

const pendente = {
  id: 's1',
  servicoId: 'sv1',
  petId: 'p1',
  servico: 'Banho',
  pet: 'Thor',
  tutor: 'Ana',
  observacoes: 'Ele tem medo de secador.',
  dataHoraDesejada: '2026-11-27T13:00:00Z',
  status: 'PENDENTE',
};

function api(
  responder?: (caminho: string) => Promise<Response>,
  { pedido = pendente as Record<string, unknown>, servicos = [] as unknown[] } = {},
) {
  const chamadas: { caminho: string; corpo: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: Request) => {
      const url = new URL(entrada.url);
      if (entrada.method === 'POST') {
        chamadas.push({ caminho: url.pathname, corpo: JSON.parse(await entrada.text()) });
        return responder?.(url.pathname) ?? json({ id: 'a1', status: 'AGENDADO' });
      }
      if (url.pathname.endsWith('/funcionarios'))
        return json([
          { id: 'f1', nome: 'Dra. Bia', ativo: true },
          { id: 'f2', nome: 'Caio', ativo: true },
        ]);
      if (url.pathname.endsWith('/recursos'))
        return json([
          { id: 'r1', nome: 'Consultório 1', tipo: 'SALA', capacidade: 1, ativo: true },
          { id: 'r2', nome: 'Aparelho de ultrassom', tipo: 'EQUIPAMENTO', capacidade: 1, ativo: true },
        ]);
      if (url.pathname.endsWith('/servicos')) return json(servicos);
      if (url.pathname.endsWith('/horarios-disponiveis')) {
        return json(['2099-11-27T15:00:00.000Z', '2099-11-27T16:00:00.000Z']);
      }
      const status = url.searchParams.get('status');
      if (status === 'RECUSADA') return json([{ ...pendente, id: 's9', status, motivoRecusa: 'Agenda cheia' }]);
      return json(status === 'PENDENTE' && chamadas.length === 0 ? [pedido] : []);
    }),
  );
  return chamadas;
}

describe('UC-41 · Solicitações pendentes na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function logado() {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes: ['agenda:editar'],
    });
  }

  it('CT-41-01: deve aceitar o pedido com o profissional escolhido', async () => {
    logado();
    const chamadas = api();
    render(<Solicitacoes />);
    expect(await screen.findByText('Banho · Thor')).toBeInTheDocument();
    expect(screen.getByText('“Ele tem medo de secador.”')).toBeInTheDocument();
    // O cartão fica enxuto: quem faz e o que usa se escolhem na janela do aceite.
    await userEvent.click(screen.getByRole('button', { name: 'Responder ao pedido: Banho · Thor' }));
    const janela = await screen.findByRole('dialog');
    await userEvent.selectOptions(within(janela).getByLabelText('Profissional'), 'Dra. Bia');
    await userEvent.click(within(janela).getByRole('button', { name: 'Aceitar pedido' }));
    expect(await screen.findByText('Banho · Thor aceito')).toBeInTheDocument();
    expect(chamadas[0]).toEqual({ caminho: '/v1/solicitacoes/s1/aceite', corpo: { profissionalId: 'f1' } });
    expect(await screen.findByText('Nenhum pedido esperando resposta')).toBeInTheDocument();
  });

  it('CT-41-02: deve exigir o motivo para recusar', async () => {
    logado();
    const chamadas = api(() => json(null, 204));
    render(<Solicitacoes />);
    await userEvent.click(await screen.findByRole('button', { name: 'Responder ao pedido: Banho · Thor' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Recusar' }));
    const confirmar = screen.getByRole('button', { name: 'Confirmar recusa' });
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Motivo da recusa (vai para o tutor)'), 'Agenda cheia na data');
    await userEvent.click(confirmar);
    expect(await screen.findByText('Banho · Thor recusado')).toBeInTheDocument();
    expect(chamadas[0]).toEqual({ caminho: '/v1/solicitacoes/s1/recusa', corpo: { motivo: 'Agenda cheia na data' } });
  });

  it('deve mostrar o conflito de agenda devolvido pela API', async () => {
    logado();
    api(() => json({ title: 'Conflito', detail: 'A profissional já tem atendimento nesse horário.' }, 409));
    render(<Solicitacoes />);
    await userEvent.click(await screen.findByRole('button', { name: 'Responder ao pedido: Banho · Thor' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Aceitar pedido' }));
    expect(await screen.findByText('A profissional já tem atendimento nesse horário.')).toBeInTheDocument();
  });

  it('deve aceitar com dois profissionais, a sala e um equipamento a mais', async () => {
    logado();
    const chamadas = api();
    render(<Solicitacoes />);
    await userEvent.click(await screen.findByRole('button', { name: 'Responder ao pedido: Banho · Thor' }));
    const janela = await screen.findByRole('dialog');
    await userEvent.selectOptions(within(janela).getByLabelText('Profissional'), 'Dra. Bia');
    await userEvent.click(within(janela).getByRole('button', { name: 'Adicionar profissional' }));
    await userEvent.selectOptions(within(janela).getByLabelText('Profissional a mais 1'), 'Caio');
    // A sala principal só lista salas; o aparelho entra como recurso a mais.
    expect(within(within(janela).getByLabelText('Sala')).queryByRole('option', { name: 'Aparelho de ultrassom' })).not.toBeInTheDocument();
    await userEvent.selectOptions(within(janela).getByLabelText('Sala'), 'Consultório 1');
    await userEvent.click(within(janela).getByRole('button', { name: 'Adicionar recurso' }));
    await userEvent.selectOptions(within(janela).getByLabelText('Recurso a mais 1'), 'Aparelho de ultrassom');
    await userEvent.click(within(janela).getByRole('button', { name: 'Aceitar pedido' }));
    expect(await screen.findByText('Banho · Thor aceito')).toBeInTheDocument();
    expect(chamadas[0]).toEqual({
      caminho: '/v1/solicitacoes/s1/aceite',
      corpo: { profissionalId: 'f1', recursoId: 'r1', profissionaisExtras: ['f2'], recursosExtras: ['r2'] },
    });
  });

  it('deve listar as recusadas com o motivo', async () => {
    logado();
    api();
    render(<Solicitacoes />);
    await screen.findByText('Banho · Thor');
    await userEvent.click(screen.getByRole('tab', { name: 'Recusadas' }));
    expect(await screen.findByRole('cell', { name: 'Agenda cheia' })).toBeInTheDocument();
  });

  it('deve propor outro horário quando o pet já tem agendamento no horário pedido', async () => {
    logado();
    let tentativas = 0;
    const chamadas = api(() => {
      tentativas += 1;
      return tentativas === 1
        ? json({ title: 'Conflito', detail: 'O pet já tem um agendamento neste horário.', codigo: 'RN14_CONFLITO_PET' }, 409)
        : json({ id: 'a1', status: 'AGENDADO' });
    });
    render(<Solicitacoes />);
    await userEvent.click(await screen.findByRole('button', { name: 'Responder ao pedido: Banho · Thor' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Aceitar pedido' }));
    expect(await screen.findByText('O pet já tem um agendamento neste horário.')).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Propor outro horário' }));
    const dia = screen.getByLabelText('Dia');
    await userEvent.clear(dia);
    await userEvent.type(dia, '2099-11-27');
    await userEvent.click(await screen.findByRole('radio', { name: new Date('2099-11-27T16:00:00.000Z').toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Propor (?!outro)/ }));
    expect(chamadas[1]).toEqual({ caminho: '/v1/solicitacoes/s1/aceite', corpo: { dataHora: '2099-11-27T16:00:00.000Z' } });
    expect(await screen.findByText('Banho · Thor: novo horário proposto')).toBeInTheDocument();
  });

  it('deve mostrar o valor e, na estadia, deixar a empresa escolher o horário do banho pedido junto', async () => {
    logado();
    const chamadas = api(undefined, {
      pedido: {
        ...pendente,
        servico: 'Diária da creche',
        pet: 'Pipoca',
        dataHoraDesejada: '2099-11-27T10:00:00.000Z',
        diarias: 1,
        valorEstimado: 180,
        adicionais: [{ servicoId: 'sv2', nome: 'Banho', duracaoMinutos: 60, preco: 60 }],
      },
      servicos: [{ id: 'sv1', categoria: 'CRECHE', cobranca: 'POR_DIARIA', horaEntrada: '07:00', horaSaida: '19:00' }],
    });
    render(<Solicitacoes />);
    expect(await screen.findByText('R$ 180,00')).toBeInTheDocument();
    expect(screen.getByText('Durante a estadia: Banho')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Responder ao pedido: Diária da creche · Pipoca' }));
    const janela = await screen.findByRole('dialog');
    // Estadia não leva recurso a mais (o box de banho seria ocupado o dia inteiro).
    expect(within(janela).queryByRole('button', { name: 'Adicionar recurso' })).not.toBeInTheDocument();
    expect(within(janela).getByRole('button', { name: 'Escolha o horário dos serviços' })).toBeDisabled();
    await userEvent.selectOptions(within(janela).getByLabelText('Quem faz Banho'), 'Caio');
    await userEvent.click(
      await within(janela).findByRole('radio', {
        name: new Date('2099-11-27T16:00:00.000Z').toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      }),
    );
    await userEvent.click(within(janela).getByRole('button', { name: 'Aceitar pedido' }));
    expect(await screen.findByText('Diária da creche · Pipoca aceito')).toBeInTheDocument();
    expect(chamadas[0]).toEqual({
      caminho: '/v1/solicitacoes/s1/aceite',
      corpo: { adicionais: [{ profissionalId: 'f2', dataHora: '2099-11-27T16:00:00.000Z' }] },
    });
  });
});
