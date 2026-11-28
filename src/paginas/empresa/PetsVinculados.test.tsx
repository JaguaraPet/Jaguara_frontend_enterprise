import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../../api/sessao';
import { PerfilPet } from './PerfilPet';
import { PetsVinculados } from './PetsVinculados';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

const thor = {
  id: 'p1',
  nome: 'Thor',
  especie: 'Cachorro',
  raca: 'SRD',
  sexo: 'MACHO',
  idade: 3,
  status: 'ATIVO',
  motivos: ['COMPARTILHAMENTO'],
  secoes: ['vacinas', 'alergias'],
};

function entrar(permissoes = ['cliente:ler', 'atendimento:ler', 'atendimento:editar']) {
  vi.spyOn(sessao, 'usuario', 'get').mockReturnValue({
    id: 'f1',
    tipo: 'FUNCIONARIO',
    perfil: 'Profissional',
    empresaId: 'e1',
    permissoes,
  });
}

function abrirPerfil() {
  render(
    <MemoryRouter initialEntries={['/pets/p1']}>
      <Routes>
        <Route path="/pets/:petId" element={<PerfilPet />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('UC-20, UC-22, UC-35 a UC-37 · Pets vinculados na web', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('CT-20-01: deve listar os pets com o motivo e as seções liberadas', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => json([thor, { ...thor, id: 'p2', nome: 'Mia', motivos: ['AGENDAMENTO'], secoes: [] }])),
    );
    render(
      <MemoryRouter>
        <PetsVinculados />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Thor')).toBeInTheDocument();
    // No cartão: por que o pet aparece (com nome), o sexo e o que o tutor liberou.
    expect(screen.getByText('Compartilhado')).toBeInTheDocument();
    expect(screen.getAllByText('Macho').length).toBeGreaterThan(0);
    expect(screen.getByText('Vê: Vacinas, Alergias')).toBeInTheDocument();
    expect(screen.getByText('Só o perfil básico')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Buscar por pet, raça ou tutor'), 'mia');
    expect(screen.queryByText('Thor')).not.toBeInTheDocument();
  });

  it('deve abrir filtrado pelo tutor quando vem da lista de clientes', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => json([thor, { ...thor, id: 'p2', nome: 'Mia', tutorNome: 'Outra Pessoa' }])),
    );
    render(
      <MemoryRouter initialEntries={['/pets?busca=Mia']}>
        <PetsVinculados />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Mia')).toBeInTheDocument();
    expect(screen.getByLabelText('Buscar por pet, raça ou tutor')).toHaveValue('Mia');
    expect(screen.queryByText('Thor')).not.toBeInTheDocument();
  });

  it('CT-22-01: deve mostrar só as seções liberadas e a alergia grave em destaque', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) =>
        new URL(entrada.url).pathname.endsWith('/linha-do-tempo')
          ? json({ title: 'Acesso negado' }, 403)
          : json({
              ...thor,
              vacinas: [{ nomeVacina: 'V10', dataAplicacao: '2026-10-01' }],
              alergias: [{ tipo: 'RESTRICAO_MEDICAMENTOSA', descricao: 'Dipirona', gravidade: 'GRAVE' }],
            }),
      ),
    );
    abrirPerfil();
    expect(await screen.findByRole('heading', { name: 'Thor' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Dipirona');
    expect(screen.getByText('V10 · 01/10/2026')).toBeInTheDocument();
    expect(screen.queryByText('Exames')).not.toBeInTheDocument();
    // CT-35-02: sem o escopo da linha do tempo, a seção não aparece.
    expect(screen.queryByText('Linha do tempo')).not.toBeInTheDocument();
  });

  it('deve mostrar o dia a dia que o tutor liberou, só para ver, numa aba própria', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) =>
        new URL(entrada.url).pathname.endsWith('/linha-do-tempo')
          ? json({ title: 'Acesso negado' }, 403)
          : json({
              ...thor,
              secoes: ['vacinas', 'peso', 'rotinas', 'sintomas', 'cio'],
              cio: { ciclos: [{ inicio: '2026-06-01', fim: '2026-06-12' }, { inicio: '2025-12-03', fim: '2025-12-14' }], resumo: { emAndamento: false, mediaDuracaoDias: 12, mediaIntervaloDias: 180, proximoPelaMedia: '2026-11-28' } },
              vacinas: [],
              pesos: [
                { data: '2026-10-26', pesoKg: 28.9 },
                { data: '2026-11-26', pesoKg: 29.5 },
              ],
              rotinas: [{ titulo: 'Passeio', tipo: 'PASSEIO', regra: 'Todo dia · 07:00 e 19:00' }],
              passeiosDaSemana: { passeios: 3, metros: 4200, segundos: 5400 },
              sintomas: [{ dataHora: '2026-11-25T15:00:00Z', titulo: 'Vômito (forte)', intensidade: 'FORTE', descricao: 'Depois do almoço' }],
            }),
      ),
    );
    abrirPerfil();
    await userEvent.click(await screen.findByRole('tab', { name: 'Dia a dia' }));
    // O peso atual em destaque e a variação desde a pesagem anterior.
    expect(screen.getAllByText('29,5 kg').length).toBeGreaterThan(0);
    expect(screen.getByText('+0,6 kg desde 26/10/2026')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Curva de peso: 28,9 kg em 26/10/2026 e 29,5 kg em 26/11/2026, em 2 pesagens.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Passeio')).toBeInTheDocument();
    expect(screen.getByText(/Todo dia · 07:00 e 19:00/)).toBeInTheDocument();
    expect(screen.getByText('Vômito (forte)')).toBeInTheDocument();
    expect(screen.getByText('Passeios nos últimos 7 dias: 3, 4,2 km em 90 min.')).toBeInTheDocument();
    expect(screen.getByText('Dura em média 12 dias, um ciclo a cada 180 dias')).toBeInTheDocument();
    expect(screen.getByText(/por volta de 28\/11\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/Depois do almoço/)).toBeInTheDocument();
    // Sem o escopo da alimentação, o cartão não aparece; e não há botão para mudar nada, só para ver tudo.
    expect(screen.queryByText('Alimentação')).not.toBeInTheDocument();
    const botoes = within(screen.getByRole('tabpanel')).queryAllByRole('button');
    expect(botoes.every((b) => /^Ver o histórico completo/.test(b.getAttribute('aria-label') ?? ''))).toBe(true);

    // O cartão do peso abre o histórico completo, com filtros e a tabela das pesagens.
    await userEvent.click(screen.getByRole('button', { name: 'Ver o histórico completo: Peso' }));
    const janela = await screen.findByRole('dialog');
    expect(within(janela).getByText('Histórico de peso · Thor')).toBeInTheDocument();
    expect(await within(janela).findByRole('cell', { name: '29,5 kg' })).toBeInTheDocument();
    expect(within(janela).getByRole('cell', { name: '+0,6 kg' })).toBeInTheDocument();
    await userEvent.click(within(janela).getByRole('button', { name: 'Clínica' }));
    expect(within(janela).getByText('Nenhuma pesagem neste filtro.')).toBeInTheDocument();
  });

  it('não deve mostrar a aba Dia a dia sem peso, alimentação ou rotinas liberados', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) =>
        new URL(entrada.url).pathname.endsWith('/linha-do-tempo') ? json([]) : json({ ...thor, vacinas: [] }),
      ),
    );
    abrirPerfil();
    expect(await screen.findByRole('tab', { name: /Linha do tempo/ })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Dia a dia' })).not.toBeInTheDocument();
  });

  it('CT-37-02: deve mostrar a recusa ao registrar alergia sem edição clínica', async () => {
    entrar();
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: Request) => {
        if (entrada.method === 'POST') return json({ title: 'Acesso negado', detail: 'Peça ao tutor a edição clínica.' }, 403);
        if (new URL(entrada.url).pathname.endsWith('/linha-do-tempo')) {
          return json([{ tipo: 'VACINACAO', titulo: 'Vacina V10', data: '2026-10-01T12:00:00Z', referenciaId: 'v1' }]);
        }
        return json({ ...thor, vacinas: [], alergias: [] });
      }),
    );
    abrirPerfil();
    // Saúde e linha do tempo ficam em abas.
    await userEvent.click(await screen.findByRole('tab', { name: 'Linha do tempo (1)' }));
    expect(screen.getByText(/Vacina V10/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Saúde' }));
    await userEvent.click(screen.getByRole('button', { name: 'Registrar alergia' }));
    const janela = await screen.findByRole('dialog');
    await userEvent.type(within(janela).getByLabelText('Descrição'), 'Frango');
    await userEvent.click(within(janela).getByRole('button', { name: 'Registrar alergia' }));
    expect(await within(janela).findByText('Alergia não registrada')).toBeInTheDocument();
    expect(within(janela).getByText('Peça ao tutor a edição clínica.')).toBeInTheDocument();
  });

  it('CT-36-03: deve alterar o exame sem perder o laudo e excluir com confirmação', async () => {
    entrar();
    const pedidos: { metodo: string; caminho: string; corpo?: unknown }[] = [];
    const completo = {
      id: 'x1',
      tipoExame: 'Hemograma',
      dataRealizacao: '2026-11-10',
      laboratorio: 'Lab Vet',
      documentoId: 'd1',
      temArquivo: true,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (entrada.method === 'PUT' || entrada.method === 'DELETE') {
          const texto = await entrada.text();
          pedidos.push({ metodo: entrada.method, caminho, ...(texto ? { corpo: JSON.parse(texto) } : {}) });
          return entrada.method === 'DELETE' ? new Response(null, { status: 204 }) : json(completo);
        }
        if (caminho.endsWith('/linha-do-tempo')) return json([]);
        if (caminho.endsWith('/exames')) return json([completo]);
        return json({
          ...thor,
          secoes: ['exames'],
          exames: [{ id: 'x1', tipoExame: 'Hemograma', dataRealizacao: '2026-11-10' }],
        });
      }),
    );
    abrirPerfil();
    await userEvent.click(await screen.findByRole('button', { name: 'Alterar o exame Hemograma' }));
    const janela = await screen.findByRole('dialog');
    const resultado = within(janela).getByLabelText('Resultado');
    await userEvent.type(resultado, 'Normal');
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Exame alterado')).toBeInTheDocument();
    expect(pedidos[0]).toEqual({
      metodo: 'PUT',
      caminho: '/v1/exames/x1',
      corpo: {
        tipoExame: 'Hemograma',
        dataRealizacao: '2026-11-10',
        laboratorio: 'Lab Vet',
        resultado: 'Normal',
        documentoId: 'd1',
      },
    });

    await userEvent.click(screen.getByRole('button', { name: 'Excluir o exame Hemograma' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Exame Hemograma excluído do histórico')).toBeInTheDocument();
    expect(pedidos[1]).toMatchObject({ metodo: 'DELETE', caminho: '/v1/exames/x1' });
  });

  it('CT-37-03: deve alterar a gravidade da alergia e excluir com confirmação', async () => {
    entrar();
    const pedidos: { metodo: string; caminho: string; corpo?: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        const caminho = new URL(entrada.url).pathname;
        if (entrada.method === 'PATCH' || entrada.method === 'DELETE') {
          const texto = await entrada.text();
          pedidos.push({ metodo: entrada.method, caminho, ...(texto ? { corpo: JSON.parse(texto) } : {}) });
          return entrada.method === 'DELETE' ? new Response(null, { status: 204 }) : json({ id: 'a1' });
        }
        if (caminho.endsWith('/linha-do-tempo')) return json([]);
        return json({
          ...thor,
          secoes: ['alergias'],
          alergias: [{ id: 'a1', tipo: 'ALERGIA', descricao: 'Frango', gravidade: 'LEVE' }],
        });
      }),
    );
    abrirPerfil();
    await userEvent.click(await screen.findByRole('button', { name: 'Alterar a alergia Frango' }));
    const janela = await screen.findByRole('dialog');
    await userEvent.selectOptions(within(janela).getByLabelText('Gravidade'), 'GRAVE');
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Alergia alterada')).toBeInTheDocument();
    expect(pedidos[0]).toEqual({
      metodo: 'PATCH',
      caminho: '/v1/alergias/a1',
      corpo: { tipo: 'ALERGIA', descricao: 'Frango', gravidade: 'GRAVE' },
    });

    await userEvent.click(screen.getByRole('button', { name: 'Excluir a alergia Frango' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Alergia Frango excluída')).toBeInTheDocument();
    expect(pedidos[1]).toMatchObject({ metodo: 'DELETE', caminho: '/v1/alergias/a1' });
  });

  it('CT-22-02: deve mostrar que o pet não está liberado', async () => {
    entrar(['cliente:ler']);
    vi.stubGlobal('fetch', vi.fn(() => json({ title: 'Acesso negado', detail: 'O tutor não liberou este pet para a sua empresa.' }, 403)));
    abrirPerfil();
    expect(await screen.findByText('Perfil indisponível')).toBeInTheDocument();
    expect(screen.getByText('O tutor não liberou este pet para a sua empresa.')).toBeInTheDocument();
  });
});
