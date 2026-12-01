import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import '../admin/logs.css';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta } from '../../componentes';
import { DetalheAgendamento } from './DetalheAgendamento';
import { LegendaAgenda } from './LegendaAgenda';
import type { AgendamentoDaAgenda, Opcao } from './DetalheAgendamento';
import { useUsuario } from '../../sessao/useUsuario';
import { diaDoInstante, diasDaSemana, hora, inicioDaSemana, rotuloDia, rotuloSemana, somarDias } from './semana';
import './agenda.css';
import './atendimento.css';
import { Icone } from '../../componentes/Icone';
import type { NomeIcone } from '../../componentes';
import { useAtualizarSozinho } from '../../tempo-real/useAtualizarSozinho';

type Agendamento = AgendamentoDaAgenda;
type Solicitacao = components['schemas']['Solicitacao'];

type Visao = 'semana' | 'dia';
const CHAVE_VISAO = 'jaguara.agenda.visao';

function lerVisao(): Visao {
  try {
    return localStorage.getItem(CHAVE_VISAO) === 'dia' ? 'dia' : 'semana';
  } catch {
    return 'semana';
  }
}

const ICONE_STATUS: Record<string, NomeIcone> = {
  REALIZADO: 'check-circle',
  CANCELADO: 'close',
  NAO_COMPARECEU: 'alert-outline',
};

const STATUS: Record<string, string> = {
  AGENDADO: 'Agendado',
  CANCELADO: 'Cancelado',
  REALIZADO: 'Realizado',
  NAO_COMPARECEU: 'Não compareceu',
};

interface Situacao {
  texto: string;
  icone?: NomeIcone;
  /** Classe da marca quando difere do status (o confirmado é um agendado com presença confirmada). */
  classe?: string;
}

/**
 * Agenda semanal da empresa (UC-24): segunda a domingo, com filtro por profissional ou
 * recurso e os pedidos que ainda esperam resposta.
 */
export function Agenda({ hoje: hojeTeste }: { hoje?: Date }) {
  const [hoje] = useState(() => hojeTeste ?? new Date());
  // Coluna da semana que vai abrir com o mouse parado (ver o onMouseOver da semana).
  const alvoDaColuna = useRef('');
  const esperaDaColuna = useRef<number | undefined>(undefined);
  const [agora] = useState(() => (hojeTeste ?? new Date()).getTime());
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeAtender = usuario?.permissoes.includes('atendimento:ler') ?? false;
  const podeAgendar = usuario?.permissoes.includes('agenda:editar') ?? false;
  const podeRegistrarPagamento = usuario?.permissoes.includes('pagamento:registrar') ?? false;
  const podeEditarAtendimento = usuario?.permissoes.includes('atendimento:editar') ?? false;
  const podeCadastrarHorario = usuario?.permissoes.includes('recurso:editar') ?? false;
  const [semHorarios, setSemHorarios] = useState(false);
  const [segunda, setSegunda] = useState(() => inicioDaSemana(hoje));
  // Semana (sete colunas) ou Dia (lista densa, para quem tem muitos compromissos no dia).
  const [visao, setVisao] = useState<Visao>(lerVisao);
  const [dia, setDia] = useState(() => diaDoInstante(hoje.toISOString()));
  const [profissionalId, setProfissionalId] = useState('');
  const [recursoId, setRecursoId] = useState('');
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [recursos, setRecursos] = useState<Opcao[]>([]);
  const [agenda, setAgenda] = useState<{
    agendamentos: Agendamento[];
    pendentes: Solicitacao[];
    pagamentoAntecipado: boolean;
  } | null>(null);
  const [erro, setErro] = useState(false);
  const [aberto, setAberto] = useState<Agendamento | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);
  // Pedido e agendamento novos do app aparecem sem F5.
  useAtualizarSozinho(() => setVersao((v) => v + 1));

  // Opções dos filtros: só as que o perfil pode ver.
  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/funcionarios', caminho).catch(() => ({ data: undefined })),
      api.GET('/empresas/{empresaId}/recursos', caminho).catch(() => ({ data: undefined })),
      api.GET('/empresas/{empresaId}/horarios-atuacao', caminho).catch(() => ({ data: undefined })),
    ]).then(([funcionarios, lista, horarios]) => {
      if (!ativo) return;
      // UC-24 FA14: sem nenhum horário de atuação, a agenda não oferece horários livres.
      setSemHorarios(Array.isArray(horarios.data) && horarios.data.length === 0);
      setProfissionais(
        (funcionarios.data ?? [])
          .filter((f) => f.ativo !== false)
          .map((f) => ({ id: f.id ?? '', nome: f.nome ?? '' })),
      );
      setRecursos(
        (lista.data ?? []).filter((r) => r.ativo !== false).map((r) => ({ id: r.id ?? '', nome: r.nome ?? '' })),
      );
    });
    return () => {
      ativo = false;
    };
  }, [empresaId]);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api
      .GET('/empresas/{empresaId}/agenda', {
        params: {
          path: { empresaId },
          query: { semana: segunda, profissionalId: profissionalId || undefined, recursoId: recursoId || undefined },
        },
      })
      .then(({ data, error }) => {
        if (!ativo) return;
        setErro(!!error);
        setAgenda({
          agendamentos: (data?.agendamentos ?? []) as Agendamento[],
          pendentes: data?.solicitacoesPendentes ?? [],
          pagamentoAntecipado: data?.pagamentoAntecipado ?? false,
        });
      });
    return () => {
      ativo = false;
    };
  }, [empresaId, segunda, profissionalId, recursoId, versao]);

  const dias = diasDaSemana(segunda);
  const diaHoje = diaDoInstante(hoje.toISOString());

  function mudarVisao(v: Visao) {
    setVisao(v);
    try {
      localStorage.setItem(CHAVE_VISAO, v);
    } catch {
      // Sem armazenamento: vale até recarregar.
    }
    // Ao trocar para o dia, fica no de hoje se ele estiver na semana mostrada.
    if (v === 'dia' && !dias.includes(dia)) setDia(dias.includes(diaHoje) ? diaHoje : segunda);
  }

  function andar(passo: number) {
    if (visao === 'semana') return setSegunda(somarDias(segunda, 7 * passo));
    const novo = somarDias(dia, passo);
    setDia(novo);
    // A API devolve a semana inteira: troca de semana só quando o dia sai dela.
    if (!dias.includes(novo)) setSegunda(somarDias(segunda, 7 * passo));
  }

  function irParaHoje() {
    setSegunda(inicioDaSemana(hoje));
    setDia(diaHoje);
  }

  const abrir = (a: Agendamento) => {
    setAviso(null);
    setAberto(a);
  };
  const podeRegistrar = (a: Agendamento) =>
    podeAtender &&
    ((a.status === 'AGENDADO' && diaDoInstante(a.dataHoraInicio!) <= diaHoje) || a.status === 'REALIZADO');
  const acao = (a: Agendamento, classe: string) =>
    // Estadia: a ação é a entrada ou a saída, no detalhe (com o diário).
    a.estadia ? (
      podeAtender && a.status === 'AGENDADO' && diaDoInstante(a.dataHoraInicio!) <= diaHoje ? (
        <button
          type="button"
          className={classe}
          onClick={() => abrir(a)}
          aria-label={`${a.entradaEm ? 'Registrar a saída de' : 'Registrar a entrada de'} ${a.petNome ?? 'pet'}`}
        >
          <Icone nome={a.entradaEm ? 'logout' : 'check'} tamanho={14} />
          <span className="agenda__acao-texto">{a.entradaEm ? 'Saída' : 'Entrada'}</span>
        </button>
      ) : null
    ) : podeRegistrar(a) ? (
      <Link
        className={`${classe}${a.status === 'REALIZADO' ? ` ${classe}--ver` : ''}`}
        to={`/agenda/${a.id}/atendimento`}
        aria-label={`${a.status === 'REALIZADO' ? 'Ver o atendimento de' : 'Registrar o atendimento de'} ${a.petNome ?? 'pet'} às ${hora(a.dataHoraInicio!)}`}
        state={{
          servicoId: a.servicoId,
          servicoNome: a.servicoNome,
          petNome: a.petNome,
          dataHoraInicio: a.dataHoraInicio,
        }}
      >
        <Icone nome={a.status === 'REALIZADO' ? 'file-document-outline' : 'clipboard-text-clock-outline'} tamanho={14} />
        <span className="agenda__acao-texto">{a.status === 'REALIZADO' ? 'Ver' : 'Registrar'}</span>
      </Link>
    ) : null;
  const diariaDoDia = (a: Agendamento, d: string) =>
    Math.round((new Date(`${d}T12:00:00`).getTime() - new Date(`${diaDoInstante(a.dataHoraInicio!)}T12:00:00`).getTime()) / 86_400_000) + 1;
  /** Estadia aparece em todos os dias que cobre; os outros, só no dia em que começam. */
  const noDia = (a: Agendamento, d: string) => {
    if (!a.dataHoraInicio) return false;
    const comeca = diaDoInstante(a.dataHoraInicio);
    if (!a.estadia || !a.dataHoraFim) return comeca === d;
    const termina = diaDoInstante(new Date(new Date(a.dataHoraFim).getTime() - 1).toISOString());
    return comeca <= d && d <= termina;
  };
  /** Situação curta: realizado, cancelado, faltou, confirmado pelo tutor ou só agendado. */
  const situacao = (a: Agendamento): Situacao => {
    if (a.status !== 'AGENDADO') return { texto: STATUS[a.status ?? ''] ?? a.status ?? '', icone: ICONE_STATUS[a.status ?? ''] };
    if (a.remarcadoDe) return { texto: 'Remarcado: esperando o tutor aceitar', icone: 'clock-outline', classe: 'aguardando' };
    if (agenda?.pagamentoAntecipado && a.situacaoPagamento === 'A_PAGAR')
      return { texto: 'Esperando o pagamento antecipado', icone: 'cash-multiple', classe: 'a_pagar' };
    if (a.estadia && a.entradaEm) return { texto: 'Hospedado agora', icone: 'bed', classe: 'hospedado' };
    if (a.confirmadoEm) return { texto: 'Confirmado', icone: 'check', classe: 'confirmado' };
    return { texto: 'Agendado' };
  };

  return (
    <div className="pagina pagina--tela agenda">
      <div className="agenda__topo">
        <h1>Agenda</h1>
        <div className="filtros__chips agenda__visao" role="group" aria-label="Ver a agenda por">
          {(['semana', 'dia'] as const).map((v) => (
            <button key={v} type="button" className="filtros__chip" aria-pressed={visao === v} onClick={() => mudarVisao(v)}>
              {v === 'semana' ? 'Semana' : 'Dia'}
            </button>
          ))}
        </div>
        <LegendaAgenda />
        <div className="agenda__barra">
          <button
            type="button"
            className="agenda__seta"
            onClick={() => andar(-1)}
            aria-label={visao === 'dia' ? 'Dia anterior' : 'Semana anterior'}
          >
            <Icone nome="chevron-left" tamanho={22} />
          </button>
          <p className="agenda__semana" aria-live="polite">
            {visao === 'dia' ? rotuloDia(dia) : `Semana de ${rotuloSemana(segunda)}`}
          </p>
          <button
            type="button"
            className="agenda__seta"
            onClick={() => andar(1)}
            aria-label={visao === 'dia' ? 'Próximo dia' : 'Próxima semana'}
          >
            <Icone nome="chevron-right" tamanho={22} />
          </button>
          <button type="button" className="botao-link botao-link--discreto" onClick={irParaHoje}>
            Hoje
          </button>
        </div>
        {podeAgendar && (
          <Link className="botao-link botao-link--primaria agenda__novo" to="/agenda/novo">
            <Icone nome="plus" tamanho={18} />
            Novo agendamento
          </Link>
        )}
      </div>

      <div className="agenda__filtros">
        {profissionais.length > 0 && (
          <label>
            Profissional
            <select value={profissionalId} onChange={(e) => setProfissionalId(e.target.value)}>
              <option value="">Todos</option>
              {profissionais.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        {recursos.length > 0 && (
          <label>
            Recurso
            <select value={recursoId} onChange={(e) => setRecursoId(e.target.value)}>
              <option value="">Todos</option>
              {recursos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        {agenda && agenda.pendentes.length > 0 && (
          <Link className="agenda__pendentes" to="/solicitacoes" role="status">
            <Icone nome="bell-outline" tamanho={18} />
            {agenda.pendentes.length === 1
              ? '1 pedido de agendamento espera resposta'
              : `${agenda.pendentes.length} pedidos de agendamento esperam resposta`}
            <Icone nome="chevron-right" tamanho={18} />
          </Link>
        )}
      </div>

      {erro && <Alerta tipo="erro" titulo="Não foi possível carregar a agenda" />}
      {semHorarios && (
        <div className="agenda__sem-horarios" role="status">
          <Icone nome="calendar-month-outline" tamanho={20} />
          <p>
            <strong>Nenhum horário de atuação cadastrado.</strong> Sem eles, os tutores não veem horários livres para
            pedir.
          </p>
          {podeCadastrarHorario && (
            <Link className="botao-link botao-link--primaria" to="/horarios">
              Cadastrar horários
            </Link>
          )}
        </div>
      )}
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}
      {agenda === null ? (
        <p role="status">Carregando…</p>
      ) : visao === 'dia' ? (
        <DiaEmLista
          itens={agenda.agendamentos.filter((a) => noDia(a, dia))}
          abrir={abrir}
          acao={acao}
          situacao={situacao}
        />
      ) : (
        <div
          className="agenda__dias preenche"
          // A coluna aberta fica marcada enquanto o mouse está na semana, também no vão entre as colunas:
          // atravessar o vão não fecha e reabre a semana. Só o estilo lê a marca; o React não a controla.
          // Só abre a coluna em que o mouse para (140 ms): passando rápido por vários dias, a semana
          // não fica abrindo e fechando, e a coluna não muda de lugar embaixo do cursor.
          onMouseOver={(e) => {
            const dia = (e.target as HTMLElement).closest('.agenda__dia');
            if (!dia) return;
            const semana = e.currentTarget;
            const n = String([...semana.children].indexOf(dia) + 1);
            if (semana.dataset.aberto === n || alvoDaColuna.current === n) return;
            alvoDaColuna.current = n;
            window.clearTimeout(esperaDaColuna.current);
            esperaDaColuna.current = window.setTimeout(() => {
              semana.dataset.aberto = n;
            }, 140);
          }}
          onMouseLeave={(e) => {
            window.clearTimeout(esperaDaColuna.current);
            alvoDaColuna.current = '';
            delete e.currentTarget.dataset.aberto;
          }}
        >
          {dias.map((d) => {
            const doDia = agenda.agendamentos.filter((a) => noDia(a, d));
            return (
              <section key={d} className={`agenda__dia${d === diaHoje ? ' agenda__dia--hoje' : ''}`} aria-label={rotuloDia(d)}>
                <h2>
                  <button
                    type="button"
                    className="agenda__ver-dia"
                    title="Ver este dia em lista"
                    onClick={() => {
                      setDia(d);
                      mudarVisao('dia');
                    }}
                  >
                    {rotuloDia(d)}
                  </button>
                  {doDia.length > 0 && <span className="agenda__contagem">{doDia.length}</span>}
                </h2>
                {doDia.length === 0 ? (
                  <p className="agenda__vazio">Livre</p>
                ) : (
                  <ul className="agenda__lista">
                    {doDia.map((a) => {
                      const status = (a.status ?? '').toLowerCase();
                      const { texto, icone, classe } = situacao(a);
                      const quem = [a.petNome ?? 'Pet', a.tutorNome].filter(Boolean).join(' · ');
                      const onde = [a.profissionalNome, a.recursoNome, ...(a.outrosNomes ?? [])].filter(Boolean).join(' · ');
                      return (
                        <li key={a.id} className={`agenda__item agenda__item--${status}`}>
                          <div className="agenda__linha">
                            <span className="agenda__hora" title={a.dataHoraFim ? `Até ${hora(a.dataHoraFim)}` : undefined}>
                              {hora(a.dataHoraInicio!)}
                            </span>
                            {icone && (
                              <span className={`agenda__marca agenda__marca--${classe ?? status}`} title={texto}>
                                <Icone nome={icone} tamanho={13} />
                                <span className="visualmente-oculto">{texto}</span>
                              </span>
                            )}
                            {a.situacaoPagamento === 'PAGA' && (
                              <span className="agenda__marca agenda__marca--pago" title="Pago">
                                <Icone nome="cash-multiple" tamanho={13} />
                                <span className="visualmente-oculto">Pago</span>
                              </span>
                            )}
                            {acao(a, 'agenda__acao')}
                          </div>
                          <button
                            type="button"
                            className="agenda__abrir"
                            onClick={() => abrir(a)}
                            aria-label={`Abrir ${a.servicoNome ?? 'serviço'} de ${a.petNome ?? 'pet'} às ${hora(a.dataHoraInicio!)}`}
                          >
                            <strong className="agenda__servico" title={a.servicoNome ?? 'Serviço'}>
                              {a.servicoNome ?? 'Serviço'}
                              {a.estadia && a.diarias && a.diarias > 1 && (
                                <span className="agenda__diaria"> · diária {diariaDoDia(a, d)} de {a.diarias}</span>
                              )}
                            </strong>
                          </button>
                          {/* Pet e tutor, e o profissional ou a sala, cada um numa linha curta com ícone. */}
                          <span
                            className="agenda__detalhe agenda__detalhe--pet"
                            title={`Pet: ${a.petNome ?? ''}${a.tutorNome ? ` · Tutor: ${a.tutorNome}` : ''}`}
                          >
                            <Icone nome="paw" tamanho={12} />
                            <span className="visualmente-oculto">Pet e tutor:</span>
                            {quem}
                          </span>
                          {onde && (
                            <span className="agenda__detalhe" title={`${a.profissionalNome ? 'Profissional' : 'Local'}: ${onde}`}>
                              <Icone nome={a.profissionalNome ? 'stethoscope' : 'storefront-outline'} tamanho={12} />
                              <span className="visualmente-oculto">{a.profissionalNome ? 'Profissional:' : 'Local:'}</span>
                              {onde}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <DetalheAgendamento
        agendamento={aberto}
        podeEditar={podeAgendar}
        profissionais={profissionais}
        recursos={recursos}
        agora={agora}
        aoFechar={() => setAberto(null)}
        podeRegistrarPagamento={podeRegistrarPagamento}
        podeAtender={podeEditarAtendimento}
        pagamentoAntecipado={agenda?.pagamentoAntecipado ?? false}
        aoMudar={(texto) => {
          setAviso(texto);
          setVersao((v) => v + 1);
        }}
      />
    </div>
  );
}

/** O dia em lista: uma linha por compromisso, com tudo à vista (pet, tutor, serviço, quem atende). */
function DiaEmLista({
  itens,
  abrir,
  acao,
  situacao,
}: {
  itens: Agendamento[];
  abrir: (a: Agendamento) => void;
  acao: (a: Agendamento, classe: string) => ReactNode;
  situacao: (a: Agendamento) => Situacao;
}) {
  if (itens.length === 0) return <p className="agenda__vazio agenda__vazio--dia">Nenhum compromisso neste dia.</p>;
  return (
    <div className="logs__tabela preenche preenche--rola agenda__dia-lista">
      <table className="tabela-responsiva">
        <thead>
          <tr>
            <th scope="col">Hora</th>
            <th scope="col">Pet e tutor</th>
            <th scope="col">Serviço</th>
            <th scope="col">Profissional e sala</th>
            <th scope="col">Situação</th>
            <th scope="col">Ações</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((a) => {
            const { texto, icone, classe } = situacao(a);
            const status = (a.status ?? '').toLowerCase();
            return (
              // A linha inteira abre o compromisso (os botões e links dela fazem o que dizem).
              <tr
                key={a.id}
                className={`agenda__linha-dia agenda__linha-dia--${status}`}
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest('a, button')) abrir(a);
                }}
              >
                <td data-rotulo="Hora" className="agenda__hora">
                  {hora(a.dataHoraInicio!)}
                  {a.dataHoraFim && <span className="agenda__ate">–{hora(a.dataHoraFim)}</span>}
                </td>
                <td data-rotulo="Pet e tutor">
                  <button type="button" className="agenda__abrir-linha" onClick={() => abrir(a)}>
                    {a.petNome ?? 'Pet'}
                  </button>
                  {a.tutorNome && <span className="agenda__ate"> · {a.tutorNome}</span>}
                </td>
                <td data-rotulo="Serviço">{a.servicoNome ?? 'Serviço'}</td>
                <td data-rotulo="Profissional e sala">
                  {[a.profissionalNome, a.recursoNome, ...(a.outrosNomes ?? [])].filter(Boolean).join(' · ') || '—'}
                </td>
                <td data-rotulo="Situação">
                  <span className={`agenda__status agenda__status--${classe ?? status}`}>
                    {icone && <Icone nome={icone} tamanho={12} />}
                    {texto}
                  </span>
                </td>
                <td className="admin__acoes">
                  <button type="button" className="botao botao--texto botao--compacto" onClick={() => abrir(a)}>
                    Abrir
                  </button>
                  {acao(a, 'agenda__acao')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
