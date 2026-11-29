import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Icone } from '../../componentes';
import { Abas } from '../../componentes/Abas';
import { useUsuario } from '../../sessao/useUsuario';
import { resumoDaSemana, textoDaJanela } from './estadias';
import { reais, rotuloCategoria } from './itensCatalogo';
import type { Recurso, Servico } from './itensCatalogo';
import '../admin/admin.css';
import './estadias.css';

type Horario = components['schemas']['HorarioAtuacao'];

const PARTES = [
  { chave: 'diarias', rotulo: 'Diárias' },
  { chave: 'turmas', rotulo: 'Turmas da creche' },
  { chave: 'baias', rotulo: 'Baias e quartos' },
] as const;
type Parte = (typeof PARTES)[number]['chave'];

/**
 * Hospedagem e creche num lugar só, separado do Catálogo e do Expediente: as diárias (com a
 * entrada e a saída), as turmas da creche (vagas, horário de cada dia e os pets) e as baias e
 * quartos do hotel. Cada item abre na janela; o passo a passo no topo diz o que falta.
 */
export function HospedagemECreche() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const editaServico = usuario?.permissoes.includes('servico:editar') ?? false;
  const editaRecurso = usuario?.permissoes.includes('recurso:editar') ?? false;
  const [parametros, setParametros] = useSearchParams();
  const parte: Parte = (PARTES.find((p) => p.chave === parametros.get('aba'))?.chave ?? 'diarias') as Parte;
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso;
  const navegar = useNavigate();
  const [diarias, setDiarias] = useState<Servico[] | null>(null);
  const [recursos, setRecursos] = useState<Recurso[] | null>(null);
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [petsPorTurma, setPetsPorTurma] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/servicos', caminho),
      api.GET('/empresas/{empresaId}/recursos', caminho),
      api.GET('/empresas/{empresaId}/horarios-atuacao', caminho).catch(() => ({ data: [] as Horario[] })),
    ]).then(async ([s, r, h]) => {
      if (!ativo) return;
      const lista = r.data ?? [];
      setDiarias((s.data ?? []).filter((x) => x.cobranca === 'POR_DIARIA'));
      setRecursos(lista.filter((x) => x.tipo === 'TURMA' || x.tipo === 'BAIA'));
      setHorarios(h.data ?? []);
      const turmas = lista.filter((x) => x.tipo === 'TURMA');
      const contagens = await Promise.all(
        turmas.map((t) =>
          api
            .GET('/recursos/{recursoId}/pets', { params: { path: { recursoId: t.id! } } })
            .then(({ data }) => [t.id!, data?.length ?? 0] as const)
            .catch(() => [t.id!, 0] as const),
        ),
      );
      if (ativo) setPetsPorTurma(Object.fromEntries(contagens));
    });
    return () => {
      ativo = false;
    };
  }, [empresaId]);

  const turmas = (recursos ?? []).filter((r) => r.tipo === 'TURMA');
  const baias = (recursos ?? []).filter((r) => r.tipo === 'BAIA');
  const temCreche = (diarias ?? []).some((d) => d.categoria === 'CRECHE');
  const temHotel = (diarias ?? []).some((d) => d.categoria === 'HOSPEDAGEM');
  const petsEmTurma = Object.values(petsPorTurma).reduce((t, n) => t + n, 0);
  const carregando = diarias === null || recursos === null;

  const irPara = (p: Parte) => setParametros(p === 'diarias' ? {} : { aba: p }, { replace: true });
  const parteOndeFica: Parte = temCreche || !temHotel ? 'turmas' : 'baias';
  // A turma que mais precisa de pets (a primeira sem nenhum, ou a primeira da lista).
  const turmaParaPets = turmas.find((t) => !petsPorTurma[t.id!]) ?? turmas[0];

  // Cada passo leva a um lugar diferente e diz para onde vai; o passo da aba aberta fica marcado.
  const passos = [
    {
      feito: (diarias ?? []).length > 0,
      titulo: '1. Diárias',
      texto: 'O preço e a entrada e saída de cada diária (hotel, creche, cuidado diurno).',
      atual: parte === 'diarias',
      acao: (diarias ?? []).length === 0 && editaServico ? 'Cadastrar a primeira diária' : 'Ver as diárias',
      ir: () =>
        (diarias ?? []).length === 0 && editaServico ? void navegar('/estadias/diarias/nova') : irPara('diarias'),
    },
    {
      feito: (!temCreche || turmas.length > 0) && (!temHotel || baias.length > 0) && (turmas.length > 0 || baias.length > 0),
      titulo: '2. Onde o pet fica',
      texto: 'Turmas da creche, com o horário de cada dia, e baias ou quartos do hotel, com as vagas.',
      atual: parte === 'turmas' || parte === 'baias',
      acao: parteOndeFica === 'turmas' ? 'Ver turmas da creche' : 'Ver baias e quartos',
      ir: () => irPara(parteOndeFica),
    },
    {
      feito: turmas.length === 0 || petsEmTurma > 0,
      titulo: '3. Pets nas turmas',
      texto: 'Cada pet da creche numa turma: a diária dele usa o horário e a vaga da turma.',
      atual: false,
      acao: turmaParaPets
        ? `Pôr pets na turma ${turmaParaPets.nome}`
        : editaRecurso
          ? 'Cadastrar uma turma primeiro'
          : 'Ainda não há turmas',
      ir: () =>
        turmaParaPets
          ? void navegar(`/estadias/turmas/${turmaParaPets.id}`, { state: { aba: 'pets' } })
          : editaRecurso
            ? void navegar('/estadias/turmas/nova')
            : irPara('turmas'),
    },
  ];

  const novo =
    parte === 'diarias'
      ? editaServico && { para: '/estadias/diarias/nova', rotulo: 'Nova diária' }
      : parte === 'turmas'
        ? editaRecurso && { para: '/estadias/turmas/nova', rotulo: 'Nova turma' }
        : editaRecurso && { para: '/estadias/baias/nova', rotulo: 'Nova baia ou quarto' };

  const abrir = (para: string) => () => void navegar(para);
  const teclado = (para: string) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      void navegar(para);
    }
  };

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <div>
          <h1>Hospedagem e creche</h1>
          <p className="pagina__descricao">Diárias, turmas da creche e baias do hotel. Banho, consulta e outros atendimentos continuam no Catálogo.</p>
        </div>
        {novo && (
          <Link className="botao-link botao-link--primaria" to={novo.para}>
            + {novo.rotulo}
          </Link>
        )}
      </div>

      {!carregando && (
        <ol className="estadias__passos" aria-label="Passo a passo">
          {passos.map((p) => (
            <li key={p.titulo}>
              <button
                type="button"
                className="estadias__passo"
                data-feito={p.feito}
                aria-current={p.atual ? 'step' : undefined}
                onClick={p.ir}
              >
                <Icone nome={p.feito ? 'check-circle' : 'check-circle-outline'} tamanho={22} />
                <span>
                  <strong>{p.titulo}</strong>
                  <span>{p.texto}</span>
                  <span className="estadias__passo-acao">
                    {p.acao}
                    <Icone nome="chevron-right" tamanho={16} />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <Abas
        abas={PARTES.map((p) => ({
          ...p,
          rotulo: `${p.rotulo}${carregando ? '' : ` (${p.chave === 'diarias' ? diarias!.length : p.chave === 'turmas' ? turmas.length : baias.length})`}`,
        }))}
        ativa={parte}
        aoMudar={(p) => setParametros(p === 'diarias' ? {} : { aba: p }, { replace: true })}
        rotulo="Partes de hospedagem e creche"
        id="estadias"
      />
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}

      <div className="preenche preenche--rola" id="estadias-painel" role="tabpanel" aria-labelledby={`estadias-aba-${parte}`}>
        {carregando ? (
          <p role="status">Carregando…</p>
        ) : parte === 'diarias' ? (
          diarias!.length === 0 ? (
            <Alerta
              tipo="info"
              titulo="Nenhuma diária ainda"
              mensagem="Cadastre a diária do hotel (por noite, com entrada e saída) ou da creche (no horário da turma) em + Nova diária."
            />
          ) : (
            <div className="estadias__grade">
              {diarias!.map((d) => (
                <article
                  key={d.id}
                  className="cartao estadias__cartao"
                  data-inativo={!d.ativo}
                  role={editaServico ? 'button' : undefined}
                  tabIndex={editaServico ? 0 : undefined}
                  aria-label={editaServico ? `Alterar ${d.nome}` : undefined}
                  onClick={editaServico ? abrir(`/estadias/diarias/${d.id}`) : undefined}
                  onKeyDown={editaServico ? teclado(`/estadias/diarias/${d.id}`) : undefined}
                >
                  <p className="estadias__etiqueta">{rotuloCategoria(d.categoria)}</p>
                  <h2 className="cartao__titulo">{d.nome}</h2>
                  <p className="estadias__preco">
                    <strong>{reais(d.preco)}</strong> por diária
                  </p>
                  <p className="estadias__linha">
                    <Icone nome="clock-outline" tamanho={18} />
                    {textoDaJanela(d)}
                  </p>
                  {d.categoria === 'CRECHE' && turmas.length > 0 && (
                    <p className="estadias__linha">
                      <Icone nome="account-group-outline" tamanho={18} />
                      Pet em turma: vale o horário da turma no dia
                    </p>
                  )}
                  {!d.ativo && <p className="estadias__linha">Inativa: o tutor não vê</p>}
                </article>
              ))}
            </div>
          )
        ) : parte === 'turmas' ? (
          turmas.length === 0 ? (
            <Alerta
              tipo="info"
              titulo="Nenhuma turma ainda"
              mensagem="A turma tem as vagas por dia, o horário de cada dia da semana e os pets dela. Crie em + Nova turma."
            />
          ) : (
            <div className="estadias__grade">
              {turmas.map((t) => {
                const semana = resumoDaSemana(horarios.filter((h) => h.recursoId === t.id));
                const pets = petsPorTurma[t.id!] ?? 0;
                return (
                  <article
                    key={t.id}
                    className="cartao estadias__cartao"
                    data-inativo={!t.ativo}
                    role="button"
                    tabIndex={0}
                    aria-label={`Abrir ${t.nome}`}
                    onClick={abrir(`/estadias/turmas/${t.id}`)}
                    onKeyDown={teclado(`/estadias/turmas/${t.id}`)}
                  >
                    <p className="estadias__etiqueta">Turma da creche</p>
                    <h2 className="cartao__titulo">{t.nome}</h2>
                    <p className="estadias__linha">
                      <Icone nome="paw" tamanho={18} />
                      {pets} {pets === 1 ? 'pet' : 'pets'} · {t.capacidade ?? 1} vagas por dia
                    </p>
                    <p className="estadias__linha" data-falta={!semana}>
                      <Icone nome="calendar-range" tamanho={18} />
                      {semana || 'Sem horário: defina os dias e horas da turma'}
                    </p>
                  </article>
                );
              })}
            </div>
          )
        ) : baias.length === 0 ? (
          <Alerta tipo="info" titulo="Nenhuma baia ou quarto" mensagem="Para o hotel: cada baia ou quarto, com quantos pets cabem. Crie em + Nova baia ou quarto." />
        ) : (
          <div className="estadias__grade">
            {baias.map((b) => (
              <article
                key={b.id}
                className="cartao estadias__cartao"
                data-inativo={!b.ativo}
                role="button"
                tabIndex={0}
                aria-label={`Abrir ${b.nome}`}
                onClick={abrir(`/estadias/baias/${b.id}`)}
                onKeyDown={teclado(`/estadias/baias/${b.id}`)}
              >
                <p className="estadias__etiqueta">Baia ou quarto</p>
                <h2 className="cartao__titulo">{b.nome}</h2>
                <p className="estadias__linha">
                  <Icone nome="bed" tamanho={18} />
                  {(b.capacidade ?? 1) === 1 ? '1 pet por vez' : `Até ${b.capacidade} pets juntos`}
                </p>
                {!b.ativo && <p className="estadias__linha">Inativa: não recebe estadias</p>}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
