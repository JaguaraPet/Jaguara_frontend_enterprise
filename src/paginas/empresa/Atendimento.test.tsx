import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { RegistrarAtendimento } from './Atendimento';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

const servicos = [
  { id: 's1', nome: 'Consulta', descricao: '', categoria: 'CONSULTA', preco: 150, duracaoMinutos: 30, ativo: true },
  { id: 's2', nome: 'Vacina V10', descricao: '', categoria: 'VACINACAO', preco: 90, duracaoMinutos: 15, ativo: true },
];

function abrir() {
  render(
    <MemoryRouter
      initialEntries={[{ pathname: '/agenda/a1/atendimento', state: { servicoId: 's1', servicoNome: 'Consulta', petNome: 'Thor' } }]}
    >
      <Routes>
        <Route path="/agenda/:agendamentoId/atendimento" element={<RegistrarAtendimento />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Banho de pet sem a carteira liberada para a clínica: o atendimento vale só a cobrança. */
const detalhe = {
  id: 'ag1',
  dataHoraInicio: '2026-11-20T12:00:00Z',
  dataHoraFim: '2026-11-20T13:00:00Z',
  status: 'AGENDADO',
  servicoId: 's1',
  servicoNome: 'Banho',
  categoria: 'BANHO_TOSA',
  petId: 'p1',
  petNome: 'Thor',
  alergias: [],
  tutorNome: 'Ana',
  profissionalNome: null,
  empresaNome: 'Pet Shop',
  podeRegistrarSaude: false,
};

describe('UC-23 · Registrar atendimento na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function entrar() {
    vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
      id: 'f1',
      tipo: 'FUNCIONARIO',
      perfil: 'Profissional',
      empresaId: 'e1',
      permissoes: ['atendimento:ler', 'atendimento:editar'],
    });
  }

  it('CT-23-01: deve registrar o atendimento com o serviço agendado e um extra', async () => {
    entrar();
    let enviado: unknown;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/servicos')) return json(servicos);
        if (/\/agendamentos\/[^/]+$/.test(caminho)) return json(detalhe);
        if (entrada.method === 'POST') {
          enviado = JSON.parse(await entrada.text());
          return json(
            {
              id: 'at1',
              status: 'FINALIZADO',
              procedimentosRealizados: 'Exame físico e vacina',
              total: 240,
              finalizadoEm: '2026-11-22T14:00:00Z',
              itens: [
                { servicoId: 's1', quantidade: 1, valorUnitario: 150 },
                { servicoId: 's2', quantidade: 1, valorUnitario: 90 },
              ],
            },
            201,
          );
        }
        return json({ title: 'Não encontrado' }, 404);
      }),
    );
    abrir();
    expect(await screen.findByRole('heading', { name: 'Atendimento · Thor' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Procedimentos realizados'), 'Exame físico e vacina');
    // O registro vai em etapas: segue até a cobrança.
    while (!screen.queryByLabelText('Serviço extra')) {
      await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Cobrança');
    await screen.findByRole('option', { name: /Vacina V10/ });
    await userEvent.selectOptions(screen.getByLabelText('Serviço extra'), 's2');
    await userEvent.click(screen.getByRole('button', { name: 'Incluir' }));
    expect(screen.getByText(/Total estimado/)).toHaveTextContent('240,00');
    // Revisão antes de finalizar: o registro, a carteira e a conta.
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Revisão');
    expect(screen.getByText('Exame físico e vacina')).toBeInTheDocument();
    expect(screen.getByText(/1× Vacina V10/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar atendimento' }));
    expect(await screen.findByText('Atendimento registrado')).toBeInTheDocument();
    expect(enviado).toEqual({
      procedimentosRealizados: 'Exame físico e vacina',
      // UC-23: o horário real do atendimento vai junto (padrão: o agendado, se já passou, ou agora).
      atendidoEm: expect.any(String),
      itens: [
        { servicoId: 's1', quantidade: 1 },
        { servicoId: 's2', quantidade: 1 },
      ],
    });
    expect(screen.getByText(/240,00/)).toBeInTheDocument();
  });

  it('deve receitar dois medicamentos, cada um como um tratamento com lembretes', async () => {
    entrar();
    const tratamentos: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/servicos')) return json(servicos);
        if (/\/agendamentos\/[^/]+$/.test(caminho)) return json({ ...detalhe, categoria: 'CONSULTA', podeRegistrarSaude: true });
        if (caminho.endsWith('/tratamentos')) {
          tratamentos.push(JSON.parse(await entrada.text()));
          return json({ id: `t${tratamentos.length}` }, 201);
        }
        if (entrada.method === 'POST') {
          return json({ id: 'at1', status: 'FINALIZADO', procedimentosRealizados: 'Consulta', total: 150, finalizadoEm: '2026-11-22T14:00:00Z', itens: [{ servicoId: 's1', quantidade: 1, valorUnitario: 150 }] }, 201);
        }
        return json({ title: 'Não encontrado' }, 404);
      }),
    );
    abrir();
    await userEvent.type(await screen.findByLabelText('Procedimentos realizados'), 'Consulta');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.type(screen.getByLabelText('Medicamento'), 'Amoxicilina');
    await userEvent.type(screen.getByLabelText('Dose'), '1 comprimido');
    await userEvent.click(screen.getByRole('button', { name: '+ Adicionar outro medicamento' }));
    const segundo = screen.getByRole('group', { name: 'Medicamento 2' });
    await userEvent.type(within(segundo).getByLabelText('Medicamento'), 'Meloxicam');
    await userEvent.type(within(segundo).getByLabelText('Dose'), '0,5 ml');
    while (!screen.queryByRole('button', { name: 'Registrar atendimento' })) {
      await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Registrar atendimento' }));
    expect(await screen.findByText(/receita com 2 medicamentos/)).toBeInTheDocument();
    expect(tratamentos.map((t) => (t as { medicamento: string }).medicamento)).toEqual(['Amoxicilina', 'Meloxicam']);
  });

  it('deve mandar o peso do pet para a curva do tutor só com a edição clínica', async () => {
    entrar();
    let enviado: Record<string, unknown> = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/servicos')) return json(servicos);
        if (/\/agendamentos\/[^/]+$/.test(caminho)) return json({ ...detalhe, podeRegistrarSaude: true });
        if (entrada.method === 'POST') {
          enviado = JSON.parse(await entrada.text()) as Record<string, unknown>;
          return json({ id: 'at1', status: 'FINALIZADO', procedimentosRealizados: 'Banho', total: 150, finalizadoEm: '2026-11-22T14:00:00Z', itens: [{ servicoId: 's1', quantidade: 1, valorUnitario: 150 }] }, 201);
        }
        return json({ title: 'Não encontrado' }, 404);
      }),
    );
    abrir();
    await userEvent.type(await screen.findByLabelText('Procedimentos realizados'), 'Banho');
    await userEvent.type(screen.getByLabelText('Peso do pet hoje (kg, opcional)'), '29,5');
    while (!screen.queryByRole('button', { name: 'Registrar atendimento' })) {
      await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Registrar atendimento' }));
    expect(await screen.findByText('Atendimento registrado')).toBeInTheDocument();
    expect(enviado.pesoKg).toBe(29.5);
  });

  it('não deve pedir o peso sem a edição clínica liberada', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/servicos')) return json(servicos);
        if (/\/agendamentos\/[^/]+$/.test(caminho)) return json(detalhe);
        return json({ title: 'Não encontrado' }, 404);
      }),
    );
    abrir();
    expect(await screen.findByLabelText('Procedimentos realizados')).toBeInTheDocument();
    expect(screen.queryByLabelText('Peso do pet hoje (kg, opcional)')).not.toBeInTheDocument();
  });

  it('CT-23-02: deve alterar o registro finalizado com justificativa', async () => {
    entrar();
    let enviado: unknown;
    const atendimento = {
      id: 'at1',
      status: 'FINALIZADO',
      procedimentosRealizados: 'Banho',
      total: 60,
      itens: [{ servicoId: 's1', quantidade: 1, valorUnitario: 60 }],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/servicos')) return json(servicos);
        if (/\/agendamentos\/[^/]+$/.test(caminho)) return json(detalhe);
        if (entrada.method === 'PATCH') {
          enviado = JSON.parse(await entrada.text());
          return json({ ...atendimento, procedimentosRealizados: 'Banho e tosa' });
        }
        return json(atendimento);
      }),
    );
    abrir();
    await userEvent.click(await screen.findByRole('button', { name: 'Alterar registro' }));
    await userEvent.clear(screen.getByLabelText('Procedimentos realizados'));
    await userEvent.type(screen.getByLabelText('Procedimentos realizados'), 'Banho e tosa');
    await userEvent.type(screen.getByLabelText('Justificativa'), 'Tosa feita e esquecida no registro');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alteração' }));
    expect(await screen.findByText('Atendimento alterado')).toBeInTheDocument();
    expect(enviado).toMatchObject({ procedimentosRealizados: 'Banho e tosa', justificativa: 'Tosa feita e esquecida no registro' });
    expect(screen.getByText('Banho e tosa')).toBeInTheDocument();
  });

  it('deve escrever os procedimentos comuns com um toque e tirar com outro', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/servicos')) return json(servicos);
        if (/\/agendamentos\/[^/]+$/.test(caminho)) return json(detalhe);
        return json({ title: 'Não encontrado' }, 404);
      }),
    );
    abrir();
    const banho = await screen.findByRole('button', { name: 'Banho', pressed: false });
    await userEvent.click(banho);
    await userEvent.click(screen.getByRole('button', { name: 'Corte de unhas' }));
    expect(screen.getByLabelText('Procedimentos realizados')).toHaveValue('Banho\nCorte de unhas');
    await userEvent.click(screen.getByRole('button', { name: 'Banho', pressed: true }));
    expect(screen.getByLabelText('Procedimentos realizados')).toHaveValue('Corte de unhas');
  });

  it('deve levar a vacina aplicada na consulta à carteira e mostrar na revisão', async () => {
    entrar();
    let vacina: Record<string, unknown> = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (caminho.endsWith('/servicos')) return json(servicos);
        if (/\/agendamentos\/[^/]+$/.test(caminho)) {
          return json({ ...detalhe, categoria: 'CONSULTA', servicoNome: 'Consulta', podeRegistrarSaude: true, alergias: ['Dipirona (grave)'] });
        }
        if (caminho.endsWith('/vacinacoes')) {
          vacina = JSON.parse(await entrada.text()) as Record<string, unknown>;
          return json({ id: 'v1' }, 201);
        }
        if (entrada.method === 'POST') {
          return json({ id: 'at1', status: 'FINALIZADO', procedimentosRealizados: 'Exame físico', total: 150, finalizadoEm: '2026-11-22T14:00:00Z', itens: [{ servicoId: 's1', quantidade: 1, valorUnitario: 150 }] }, 201);
        }
        return json({ title: 'Não encontrado' }, 404);
      }),
    );
    abrir();
    expect(await screen.findByText(/Alergias e restrições: Dipirona \(grave\)/)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Exame físico' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(screen.getByLabelText('Também apliquei uma vacina'));
    await userEvent.type(screen.getByLabelText('Vacina'), 'V10');
    await userEvent.type(screen.getByLabelText('Lote'), 'L123');
    await userEvent.click(screen.getByRole('button', { name: 'Em 1 ano' }));
    while (!screen.queryByRole('button', { name: 'Registrar atendimento' })) {
      await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    expect(screen.getByText(/Vacina V10, lote L123, próxima dose em/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar atendimento' }));
    expect(await screen.findByText('Foi para o app do tutor')).toBeInTheDocument();
    expect(vacina).toMatchObject({ nomeVacina: 'V10', lote: 'L123', dataProximaDose: expect.any(String) });
  });
});
