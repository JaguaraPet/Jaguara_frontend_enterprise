import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { CadastrarPet } from './CadastrarPet';
import { NovoAgendamento } from './NovoAgendamento';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

const nove = '2026-11-25T12:00:00.000Z';
const dez = '2026-11-25T13:00:00.000Z';

function servidor(resposta: () => Promise<Response>, livresDaSala?: string[]) {
  const enviados: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: Request) => {
      const url = new URL(entrada.url);
      const caminho = url.pathname;
      if (entrada.method === 'POST') {
        enviados.push(JSON.parse(await entrada.text()));
        return resposta();
      }
      if (caminho.endsWith('/pets-vinculados')) {
        return json([{ id: 'p1', nome: 'Thor', especie: 'Cachorro', raca: 'SRD', sexo: 'MACHO', status: 'ATIVO', motivos: ['CLIENTE'], secoes: [] }]);
      }
      if (caminho.endsWith('/servicos')) {
        return json([{ id: 's1', nome: 'Banho', descricao: '', categoria: 'BANHO_TOSA', preco: 60, duracaoMinutos: 60, ativo: true }]);
      }
      if (caminho.endsWith('/funcionarios')) return json([{ id: 'f1', nome: 'Dra. Júlia', ativo: true }]);
      if (caminho.endsWith('/recursos')) return json([{ id: 'r1', nome: 'Sala de banho', tipo: 'SALA', ativo: true }]);
      if (caminho.endsWith('/horarios-disponiveis')) {
        // Com a sala escolhida, a API devolve só os horários livres para ela.
        if (livresDaSala && url.searchParams.get('recursoId')) return json(livresDaSala);
        return json(url.searchParams.get('data') === '2026-11-25' ? [nove, dez] : []);
      }
      return json([]);
    }),
  );
  return enviados;
}

async function preencher() {
  await userEvent.selectOptions(await screen.findByLabelText('Pet'), 'p1');
  await screen.findByRole('option', { name: /Banho/ });
  await userEvent.selectOptions(screen.getByLabelText('Serviço'), 's1');
  await userEvent.type(screen.getByLabelText('Data'), '2026-11-25');
  await userEvent.selectOptions(screen.getByLabelText('Sala (opcional)'), 'r1');
  await userEvent.click(await screen.findByLabelText(new Date(nove).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })));
}

const abrir = () =>
  render(
    <MemoryRouter>
      <NovoAgendamento />
    </MemoryRouter>,
  );

describe('UC-39 · Novo agendamento na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function entrar() {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'e1',
      tipo: 'EMPRESA',
      perfil: 'Proprietário',
      empresaId: 'e1',
      permissoes: ['agenda:ler', 'agenda:editar'],
    });
  }

  it('CT-39-01: deve agendar no horário livre e avisar que o tutor foi notificado', async () => {
    entrar();
    const enviados = servidor(() => json({ id: 'a1', status: 'AGENDADO' }, 201));
    abrir();
    await preencher();
    await userEvent.click(screen.getByRole('button', { name: 'Agendar' }));
    expect(await screen.findByText('Agendamento criado')).toBeInTheDocument();
    expect(screen.getByText(/O tutor foi avisado/)).toBeInTheDocument();
    expect(enviados[0]).toEqual({ petId: 'p1', servicoId: 's1', dataHoraInicio: nove, recursoId: 'r1' });
  });

  it('CT-39-02: deve mostrar a recusa por conflito de recurso', async () => {
    entrar();
    servidor(() => json({ title: 'Recurso ocupado neste horário', codigo: 'RN29_CONFLITO_RECURSO' }, 409));
    abrir();
    await preencher();
    await userEvent.click(screen.getByRole('button', { name: 'Agendar' }));
    expect(await screen.findByText('Agendamento não criado')).toBeInTheDocument();
    expect(screen.getByText('Recurso ocupado neste horário')).toBeInTheDocument();
  });

  it('deve mostrar como ocupado o horário em que a sala escolhida já está em uso', async () => {
    entrar();
    servidor(() => json({ id: 'a1' }, 201), [dez]);
    abrir();
    await userEvent.selectOptions(await screen.findByLabelText('Pet'), 'p1');
    await screen.findByRole('option', { name: /Banho/ });
    await userEvent.selectOptions(screen.getByLabelText('Serviço'), 's1');
    await userEvent.type(screen.getByLabelText('Data'), '2026-11-25');
    await userEvent.selectOptions(screen.getByLabelText('Sala (opcional)'), 'r1');
    const horaNove = new Date(nove).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const ocupado = await screen.findByRole('radio', { name: `${horaNove} Ocupado` });
    expect(ocupado).toBeDisabled();
    expect(screen.getByRole('radio', { name: new Date(dez).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) })).toBeEnabled();
  });

  it('deve avisar quando a data não tem horário livre', async () => {
    entrar();
    servidor(() => json({}, 201));
    abrir();
    await userEvent.selectOptions(await screen.findByLabelText('Pet'), 'p1');
    await screen.findByRole('option', { name: /Banho/ });
    await userEvent.selectOptions(screen.getByLabelText('Serviço'), 's1');
    await userEvent.type(screen.getByLabelText('Data'), '2026-11-26');
    expect(await screen.findByText('Nenhum horário livre nesta data.')).toBeInTheDocument();
  });

  it('UC-39 FA4: deve avisar quando não há serviço ativo e levar ao catálogo', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/servicos')) return json([{ id: 's1', nome: 'Banho', preco: 60, duracaoMinutos: 60, ativo: false }]);
        return json([]);
      }),
    );
    abrir();
    expect(await screen.findByText('Nenhum serviço ativo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cadastrar serviço' })).toHaveAttribute('href', '/catalogo/servicos/novo');
  });

  it('UC-39 FA7: deve ir cadastrar o pet e voltar sem perder o que já foi escolhido', async () => {
    entrar();
    servidor(() => json({}, 201));
    render(
      <MemoryRouter initialEntries={['/agenda/novo']}>
        <Routes>
          <Route path="/agenda/novo" element={<NovoAgendamento />} />
          <Route path="/pets/novo" element={<CadastrarPet />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole('option', { name: /Banho/ });
    await userEvent.selectOptions(screen.getByLabelText('Serviço'), 's1');
    await userEvent.type(screen.getByLabelText('Data'), '2026-11-25');
    await userEvent.click(screen.getByRole('link', { name: 'Cadastrar pet' }));
    await userEvent.click(await screen.findByRole('link', { name: 'Voltar para o agendamento' }));
    expect(await screen.findByLabelText('Serviço')).toHaveValue('s1');
    expect(screen.getByLabelText('Data')).toHaveValue('2026-11-25');
  });
});
