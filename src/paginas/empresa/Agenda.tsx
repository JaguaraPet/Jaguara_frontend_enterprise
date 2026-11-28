import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta } from '../../componentes';
import { DetalheAgendamento } from './DetalheAgendamento';
import type { AgendamentoDaAgenda, Opcao } from './DetalheAgendamento';
import { useUsuario } from '../../sessao/useUsuario';
import { diaDoInstante, diasDaSemana, hora, inicioDaSemana, rotuloDia, rotuloSemana, somarDias } from './semana';
import './agenda.css';
import './atendimento.css';
import { Icone } from '../../componentes/Icone';

type Agendamento = AgendamentoDaAgenda;
type Solicitacao = components['schemas']['Solicitacao'];

const STATUS: Record<string, string> = {
  AGENDADO: 'Agendado',
  CANCELADO: 'Cancelado',
  REALIZADO: 'Realizado',
  NAO_COMPARECEU: 'Não compareceu',
};

/**
 * Agenda semanal da empresa (UC-24): segunda a domingo, com filtro por profissional ou
 * recurso e os pedidos que ainda esperam resposta.
 */
export function Agenda({ hoje: hojeTeste }: { hoje?: Date }) {
  const [hoje] = useState(() => hojeTeste ?? new Date());
  const [agora] = useState(() => (hojeTeste ?? new Date()).getTime());
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeAtender = usuario?.permissoes.includes('atendimento:ler') ?? false;
  const podeAgendar = usuario?.permissoes.includes('agenda:editar') ?? false;
  const podeCadastrarHorario = usuario?.permissoes.includes('recurso:editar') ?? false;
  const [semHorarios, setSemHorarios] = useState(false);
  const [segunda, setSegunda] = useState(() => inicioDaSemana(hoje));
  const [profissionalId, setProfissionalId] = useState('');
  const [recursoId, setRecursoId] = useState('');
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [recursos, setRecursos] = useState<Opcao[]>([]);
  const [agenda, setAgenda] = useState<{ agendamentos: Agendamento[]; pendentes: Solicitacao[] } | null>(null);
  const [erro, setErro] = useState(false);
  const [aberto, setAberto] = useState<Agendamento | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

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
        });
      });
    return () => {
      ativo = false;
    };
  }, [empresaId, segunda, profissionalId, recursoId, versao]);

  const dias = diasDaSemana(segunda);
  const diaHoje = diaDoInstante(hoje.toISOString());

  return (
    <div className="pagina pagina--tela agenda">
      <div className="agenda__topo">
        <h1>Agenda</h1>
        <div className="agenda__barra">
          <button
            type="button"
            className="agenda__seta"
            onClick={() => setSegunda(somarDias(segunda, -7))}
            aria-label="Semana anterior"
          >
            <Icone nome="chevron-left" tamanho={22} />
          </button>
          <p className="agenda__semana" aria-live="polite">
            Semana de {rotuloSemana(segunda)}
          </p>
          <button
            type="button"
            className="agenda__seta"
            onClick={() => setSegunda(somarDias(segunda, 7))}
            aria-label="Próxima semana"
          >
            <Icone nome="chevron-right" tamanho={22} />
          </button>
          <button type="button" className="botao-link botao-link--discreto" onClick={() => setSegunda(inicioDaSemana(hoje))}>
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
      ) : (
        <div className="agenda__dias preenche">
          {dias.map((dia) => {
            const doDia = agenda.agendamentos.filter((a) => a.dataHoraInicio && diaDoInstante(a.dataHoraInicio) === dia);
            return (
              <section key={dia} className={`agenda__dia${dia === diaHoje ? ' agenda__dia--hoje' : ''}`} aria-label={rotuloDia(dia)}>
                <h2>
                  {rotuloDia(dia)}
                  {doDia.length > 0 && <span className="agenda__contagem">{doDia.length}</span>}
                </h2>
                {doDia.length === 0 ? (
                  <p className="agenda__vazio">Livre</p>
                ) : (
                  <ul className="agenda__lista">
                    {doDia.map((a) => {
                      const status = (a.status ?? '').toLowerCase();
                      const detalhe = [a.profissionalNome, a.recursoNome].filter(Boolean).join(' · ');
                      return (
                        <li key={a.id} className={`agenda__item agenda__item--${status}`}>
                          <div className="agenda__linha">
                            <span className="agenda__hora">
                              {hora(a.dataHoraInicio!)}
                              {a.dataHoraFim && `–${hora(a.dataHoraFim)}`}
                            </span>
                            {status !== 'agendado' ? (
                              <span className={`agenda__status agenda__status--${status}`}>
                                {STATUS[a.status ?? ''] ?? a.status}
                              </span>
                            ) : (
                              a.confirmadoEm && (
                                <span className="agenda__status agenda__status--confirmado" title="O tutor confirmou a presença">
                                  <Icone nome="check" tamanho={12} />
                                  Confirmado
                                </span>
                              )
                            )}
                          </div>
                          <button
                            type="button"
                            className="agenda__abrir"
                            onClick={() => {
                              setAviso(null);
                              setAberto(a);
                            }}
                            aria-label={`Abrir ${a.servicoNome ?? 'serviço'} de ${a.petNome ?? 'pet'} às ${hora(a.dataHoraInicio!)}`}
                          >
                            <strong className="agenda__servico" title={a.servicoNome ?? 'Serviço'}>
                              {a.servicoNome ?? 'Serviço'}
                            </strong>
                          </button>
                          {/* Quem é quem no cartão: pet, tutor e profissional (ou a sala, sem profissional). */}
                          <span className="agenda__pet">
                            <span className="agenda__papel">Pet</span>
                            {a.petNome ?? 'Pet'}
                          </span>
                          {a.tutorNome && (
                            <span className="agenda__detalhe" title={`Tutor: ${a.tutorNome}`}>
                              <span className="agenda__papel">Tutor</span>
                              {a.tutorNome}
                            </span>
                          )}
                          {detalhe && (
                            <span className="agenda__detalhe" title={detalhe}>
                              <span className="agenda__papel">{a.profissionalNome ? 'Prof.' : 'Local'}</span>
                              {detalhe}
                            </span>
                          )}
                          {podeAtender &&
                          ((a.status === 'AGENDADO' && diaDoInstante(a.dataHoraInicio!) <= diaHoje) ||
                            a.status === 'REALIZADO') ? (
                            <Link
                              className={`agenda__acao${a.status === 'REALIZADO' ? ' agenda__acao--ver' : ''}`}
                              to={`/agenda/${a.id}/atendimento`}
                              aria-label={`${a.status === 'REALIZADO' ? 'Ver o atendimento de' : 'Registrar o atendimento de'} ${a.petNome ?? 'pet'} às ${hora(a.dataHoraInicio!)}`}
                              state={{
                                servicoId: a.servicoId,
                                servicoNome: a.servicoNome,
                                petNome: a.petNome,
                                dataHoraInicio: a.dataHoraInicio,
                              }}
                            >
                              {a.status === 'REALIZADO' ? 'Ver' : 'Registrar'}
                            </Link>
                          ) : (
                            <span className="agenda__acao agenda__acao--vazia" aria-hidden="true" />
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
        aoMudar={(texto) => {
          setAviso(texto);
          setVersao((v) => v + 1);
        }}
      />
    </div>
  );
}
