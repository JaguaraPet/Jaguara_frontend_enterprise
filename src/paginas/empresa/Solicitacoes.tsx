import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Icone } from '../../componentes';
import { Janela } from '../../componentes/Janela';
import { Abas } from '../../componentes/Abas';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import { ListaDeEscolhas } from './EscolhasDoAgendamento';
import { reais, serveParaEstadia, TIPOS_RECURSO } from './itensCatalogo';
import type { TipoRecurso } from './itensCatalogo';
import '../admin/admin.css';
import '../admin/logs.css';
import './indicadores.css';
import './solicitacoes.css';
import { useAtualizarSozinho } from '../../tempo-real/useAtualizarSozinho';

type Solicitacao = components['schemas']['Solicitacao'];
type Status = components['schemas']['StatusSolicitacao'];
type Opcao = { id: string; nome: string };
type RecursoOpcao = Opcao & { tipo: TipoRecurso; capacidade: number };
type ServicoOpcao = { id: string; categoria: string; cobranca?: string; horaEntrada?: string; horaSaida?: string };
type Aviso = { tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string };

const STATUS: Record<Status, string> = {
  PENDENTE: 'Pendentes',
  ACEITA: 'Aceitas',
  RECUSADA: 'Recusadas',
  CANCELADA: 'Canceladas',
  CONCLUIDA: 'Concluídas',
  ENCERRADA: 'Encerradas',
};

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const diaLocal = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('sv-SE') : new Date().toLocaleDateString('sv-SE'));

const dataHora = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';


/** "qua., 02/12" */
const diaCurto = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '';

/** Quando: hora marcada, ou a entrada e a saída da diária (check-in e check-out). */
function quando(s: Solicitacao, servico?: ServicoOpcao): string {
  if (!s.diarias) return dataHora(s.dataHoraDesejada);
  const diarias = `${s.diarias} ${s.diarias === 1 ? 'diária' : 'diárias'}`;
  if (servico?.horaEntrada && servico.horaSaida && s.dataHoraDesejada) {
    const entrada = new Date(s.dataHoraDesejada);
    const passaANoite = servico.horaSaida <= servico.horaEntrada;
    const saida = new Date(entrada.getTime() + (passaANoite ? s.diarias : s.diarias - 1) * 86_400_000);
    return `Entrada ${diaCurto(s.dataHoraDesejada)} a partir das ${servico.horaEntrada} · saída ${diaCurto(saida.toISOString())} até as ${servico.horaSaida} · ${diarias}`;
  }
  return `Chegada ${dataHora(s.dataHoraDesejada)} · ${diarias}`;
}

/** Dias da estadia (AAAA-MM-DD), da entrada até a saída. */
function diasDaEstadia(s: Solicitacao, servico?: ServicoOpcao): string[] {
  if (!s.dataHoraDesejada || !s.diarias) return [];
  const passaANoite = servico?.horaEntrada && servico.horaSaida ? servico.horaSaida <= servico.horaEntrada : servico?.categoria === 'HOSPEDAGEM';
  const total = passaANoite ? s.diarias : s.diarias - 1;
  const base = new Date(s.dataHoraDesejada);
  return Array.from({ length: total + 1 }, (_, i) => diaLocal(new Date(base.getTime() + i * 86_400_000).toISOString()));
}

/** Saída da estadia com entrada e saída definidas (check-out), para limitar os horários. */
function saidaDaEstadia(s: Solicitacao, servico?: ServicoOpcao): Date | null {
  if (!s.dataHoraDesejada || !s.diarias || !servico?.horaEntrada || !servico.horaSaida) return null;
  const dias = diasDaEstadia(s, servico);
  return new Date(`${dias[dias.length - 1]}T${servico.horaSaida}:00-03:00`);
}

type Escolha = { dia: string; dataHora: string; profissionalId: string };

/**
 * Um serviço pedido junto com a estadia (o banho do hóspede): a empresa escolhe o dia, o
 * horário livre e quem faz. O tutor não marca hora: o pet fica o período inteiro.
 */
function DuranteAEstadia({
  adicional,
  dias,
  entrada,
  saida,
  petId,
  profissionais,
  escolha,
  aoMudar,
}: {
  adicional: { servicoId?: string; nome?: string; duracaoMinutos?: number; preco?: number };
  dias: string[];
  entrada: Date;
  saida: Date | null;
  petId?: string;
  profissionais: Opcao[];
  escolha: Escolha;
  aoMudar: (e: Escolha) => void;
}) {
  const [vagas, setVagas] = useState<string[] | null>(null);
  const duracao = (adicional.duracaoMinutos ?? 0) * 60_000;
  useEffect(() => {
    if (!adicional.servicoId || !escolha.dia) return;
    let ativo = true;
    void api
      .GET('/servicos/{servicoId}/horarios-disponiveis', {
        params: {
          path: { servicoId: adicional.servicoId },
          query: {
            data: escolha.dia,
            ...(petId ? { petId } : {}),
            ...(escolha.profissionalId ? { profissionalId: escolha.profissionalId } : {}),
          },
        },
      })
      .then(({ data }) => {
        if (!ativo) return;
        // Só os horários em que o pet já chegou e ainda não saiu.
        setVagas(
          (data ?? []).filter((v) => {
            const t = new Date(v).getTime();
            return t >= entrada.getTime() && (!saida || t + duracao <= saida.getTime()) && t > Date.now();
          }),
        );
      })
      .catch(() => ativo && setVagas([]));
    return () => {
      ativo = false;
      setVagas(null);
    };
  }, [adicional.servicoId, escolha.dia, escolha.profissionalId, petId, entrada, saida, duracao]);

  const nome = adicional.nome ?? 'Serviço';
  return (
    <div className="pedido__durante">
      <p className="pedido__durante-titulo">
        <strong>{nome}</strong>
        {adicional.duracaoMinutos ? ` · ${adicional.duracaoMinutos} min` : ''}
        {adicional.preco !== undefined ? ` · ${reais(adicional.preco)}` : ''}
      </p>
      <div className="pedido__escolha">
        <label className="admin__selecao">
          {`Dia de ${nome}`}
          <select value={escolha.dia} onChange={(e) => aoMudar({ ...escolha, dia: e.target.value, dataHora: '' })}>
            {dias.map((d) => (
              <option key={d} value={d}>
                {diaCurto(`${d}T12:00:00-03:00`)}
              </option>
            ))}
          </select>
        </label>
        <label className="admin__selecao">
          {`Quem faz ${nome}`}
          <select value={escolha.profissionalId} onChange={(e) => aoMudar({ ...escolha, profissionalId: e.target.value, dataHora: '' })}>
            <option value="">Sem profissional definido</option>
            {profissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      {vagas === null ? (
        <p role="status" className="campo__ajuda">
          Procurando horários…
        </p>
      ) : vagas.length === 0 ? (
        <p className="campo__ajuda">Nenhum horário livre neste dia enquanto o pet está aqui. Escolha outro dia ou outra pessoa.</p>
      ) : (
        <fieldset className="solicitacoes__vagas">
          <legend>{`Horário de ${nome}`}</legend>
          {vagas.map((v) => (
            <label key={v} className="filtros__chip" data-marcado={escolha.dataHora === v}>
              <input
                type="radio"
                name={`durante-${adicional.servicoId}-${escolha.dia}`}
                value={v}
                checked={escolha.dataHora === v}
                onChange={() => aoMudar({ ...escolha, dataHora: v })}
              />
              {hora(v)}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

type Modo = 'aceitar' | 'propor' | 'recusar';

/**
 * Um pedido pendente: o cartão mostra o que é, quando, de quem e o valor; clicar nele abre a
 * janela com tudo para responder (aceitar escolhendo quem faz e o que usa, propor outra data ou
 * outro horário, ou recusar com o motivo).
 */
function Pedido({
  s,
  profissionais,
  recursos,
  servicos,
  aoResponder,
}: {
  s: Solicitacao;
  profissionais: Opcao[];
  recursos: RecursoOpcao[];
  servicos: ServicoOpcao[];
  aoResponder: (aviso: Aviso) => void;
}) {
  const servico = servicos.find((x) => x.id === s.servicoId);
  const estadia = !!s.diarias || servico?.cobranca === 'POR_DIARIA';
  const comJanela = estadia && !!servico?.horaEntrada;
  const adicionais = s.adicionais ?? [];
  const dias = estadia ? diasDaEstadia(s, servico) : [];
  const [entrada] = useState(() => new Date(s.dataHoraDesejada ?? Date.now()));
  const [saida] = useState(() => saidaDaEstadia(s, servico));
  const [aberto, setAberto] = useState(false);
  const [modo, setModo] = useState<Modo>('aceitar');
  /** Profissionais: o primeiro faz o serviço; os outros entram junto. */
  const [equipe, setEquipe] = useState<string[]>(['']);
  /** Na estadia, a vaga; no atendimento, a sala. */
  const [recursoId, setRecursoId] = useState('');
  /** Outros recursos ocupados junto (equipamento, veículo...), só no atendimento. */
  const [outros, setOutros] = useState<string[]>([]);
  /** Quem faz cada serviço adicional da visita, na ordem pedida. */
  const [quemFaz, setQuemFaz] = useState<string[]>(() => adicionais.map(() => ''));
  /** Na estadia: dia, horário e quem faz cada serviço pedido junto. */
  const [durante, setDurante] = useState<Escolha[]>(() => adicionais.map(() => ({ dia: dias[0] ?? '', dataHora: '', profissionalId: '' })));
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  /** O horário pedido não cabe (pet, profissional ou sala ocupados): sugerir outro. */
  const [semVaga, setSemVaga] = useState(false);
  const [dia, setDia] = useState(() => diaLocal(s.dataHoraDesejada));
  const [vagas, setVagas] = useState<string[] | null>(null);
  const [escolhida, setEscolhida] = useState('');
  const titulo = `${s.servico ?? 'Serviço'} · ${s.pet ?? 'Pet'}`;
  const profissionalId = equipe[0] ?? '';
  const outraData = comJanela ? 'outra data' : 'outro horário';

  // Vagas da estadia (baia, quarto, turma) ou salas do atendimento, cada uma no seu tipo.
  const porTipo = (lista: RecursoOpcao[]) =>
    TIPOS_RECURSO.map((t) => ({ rotulo: t.rotulo, opcoes: lista.filter((r) => r.tipo === t.valor) })).filter((g) => g.opcoes.length > 0);
  const principais = estadia ? recursos.filter(serveParaEstadia) : recursos.filter((r) => r.tipo === 'SALA');
  const aMais = estadia ? [] : recursos.filter((r) => r.id !== recursoId && r.tipo !== 'BAIA' && r.tipo !== 'TURMA');
  const faltaHorario = estadia && durante.some((d) => !d.dataHora);

  function abrir(m: Modo = 'aceitar') {
    setModo(m);
    setErro(null);
    setAberto(true);
  }

  // Horários livres do dia escolhido, já descontando o pet e quem foi escolhido para atender.
  useEffect(() => {
    if (!aberto || modo !== 'propor' || !s.servicoId || !dia) return;
    let ativo = true;
    void api
      .GET('/servicos/{servicoId}/horarios-disponiveis', {
        params: {
          path: { servicoId: s.servicoId },
          query: {
            data: dia,
            ...(s.petId ? { petId: s.petId } : {}),
            ...(profissionalId && !estadia ? { profissionalId } : {}),
            ...(recursoId ? { recursoId } : {}),
            ...(s.adicionais?.length && !estadia ? { adicionais: s.adicionais.map((a) => a.servicoId!) } : {}),
            ...(s.diarias ? { diarias: s.diarias } : {}),
          },
        },
      })
      .then(({ data }) => {
        if (ativo) setVagas((data ?? []).filter((v) => new Date(v).getTime() > Date.now()));
      })
      .catch(() => ativo && setVagas([]));
    return () => {
      ativo = false;
      setVagas(null);
      setEscolhida('');
    };
  }, [aberto, modo, dia, s, profissionalId, recursoId, estadia]);

  async function aceitar(outro?: string) {
    setEnviando(true);
    setErro(null);
    const extras = equipe.slice(1).filter(Boolean);
    const recursosExtras = outros.filter(Boolean);
    // Proposta de outra data na estadia: os serviços de dentro andam junto, mesmo horário.
    const deslocamento = outro && s.dataHoraDesejada ? new Date(outro).getTime() - new Date(s.dataHoraDesejada).getTime() : 0;
    const { error } = await api.POST('/solicitacoes/{solicitacaoId}/aceite', {
      params: { path: { solicitacaoId: s.id! } },
      body: {
        ...(profissionalId && !estadia ? { profissionalId } : {}),
        ...(recursoId ? { recursoId } : {}),
        ...(extras.length && !estadia ? { profissionaisExtras: extras } : {}),
        ...(recursosExtras.length ? { recursosExtras } : {}),
        ...(adicionais.length
          ? {
              adicionais: estadia
                ? durante.map((d) => ({
                    ...(d.profissionalId ? { profissionalId: d.profissionalId } : {}),
                    ...(d.dataHora ? { dataHora: new Date(new Date(d.dataHora).getTime() + deslocamento).toISOString() } : {}),
                  }))
                : quemFaz.map((p) => (p ? { profissionalId: p } : {})),
            }
          : {}),
        ...(outro ? { dataHora: outro } : {}),
      },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      setSemVaga(/CONFLITO|RN14|RN29|SEM_VAGA/.test((error as { codigo?: string }).codigo ?? ''));
      return;
    }
    setAberto(false);
    aoResponder(
      outro
        ? {
            tipo: 'sucesso',
            titulo: `${titulo}: ${comJanela ? 'nova data proposta' : 'novo horário proposto'}`,
            mensagem: `Sugerimos ${comJanela ? diaCurto(outro) : dataHora(outro)}. O tutor aceita ou recusa no app; até lá, fica reservado na agenda.`,
          }
        : { tipo: 'sucesso', titulo: `${titulo} aceito`, mensagem: 'O agendamento entrou na agenda e o tutor recebeu o aviso.' },
    );
  }

  async function recusar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    const { error } = await api.POST('/solicitacoes/{solicitacaoId}/recusa', {
      params: { path: { solicitacaoId: s.id! } },
      body: { motivo: motivo.trim() },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    setAberto(false);
    aoResponder({ tipo: 'sucesso', titulo: `${titulo} recusado`, mensagem: 'O tutor recebeu o motivo por e-mail.' });
  }

  const valor = s.valorEstimado !== undefined ? reais(s.valorEstimado) : null;
  const resumoAdicionais =
    adicionais.length > 0 && `${estadia ? 'Durante a estadia' : 'Em seguida'}: ${adicionais.map((a) => a.nome).join(', ')}`;

  return (
    <>
      <Cartao
        titulo={titulo}
        subtitulo={`${quando(s, servico)} · ${s.tutor ?? 'Tutor'}`}
        className="pedido"
        role="button"
        tabIndex={0}
        aria-label={`Responder ao pedido: ${titulo}`}
        aria-labelledby={undefined}
        onClick={() => abrir()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            abrir();
          }
        }}
      >
        {valor && (
          <p className="pedido__valor">
            <strong>{valor}</strong> <span>estimado</span>
          </p>
        )}
        {resumoAdicionais && <p className="pedido__adicionais">{resumoAdicionais}</p>}
        {s.observacoes && <p className="solicitacoes__obs">“{s.observacoes}”</p>}
        <span className="pedido__abrir" aria-hidden="true">
          Responder
          <Icone nome="chevron-right" tamanho={18} />
        </span>
      </Cartao>

      <Janela aberto={aberto} aoFechar={() => setAberto(false)} titulo={`Pedido: ${titulo}`}>
        <div className="pedido__janela">
          <div className="pedido__resumo">
            <p className="pedido__quando">
              <strong>{quando(s, servico)}</strong> · pedido de {s.tutor ?? 'tutor'}
            </p>
            {valor && (
              <p className="pedido__valor">
                <strong>{valor}</strong>{' '}
                <span>
                  estimado
                  {adicionais.length > 0 && adicionais.every((a) => a.preco !== undefined)
                    ? ` (${s.servico}${s.diarias ? ` · ${s.diarias} ${s.diarias === 1 ? 'diária' : 'diárias'}` : ''} + ${adicionais.map((a) => `${a.nome} ${reais(a.preco!)}`).join(' + ')})`
                    : ''}
                  . Pacote ou plano do pet podem baixar.
                </span>
              </p>
            )}
            {s.observacoes && <p className="solicitacoes__obs">“{s.observacoes}”</p>}
          </div>

          <div className="pedido__modos" role="group" aria-label="O que fazer com o pedido">
            <button type="button" className="filtros__chip" aria-pressed={modo === 'aceitar'} onClick={() => setModo('aceitar')}>
              Aceitar
            </button>
            <button type="button" className="filtros__chip" aria-pressed={modo === 'propor'} onClick={() => setModo('propor')}>
              {comJanela ? 'Propor outra data' : 'Propor outro horário'}
            </button>
            <button type="button" className="filtros__chip" aria-pressed={modo === 'recusar'} onClick={() => setModo('recusar')}>
              Recusar
            </button>
          </div>

          {erro && (
            <Alerta
              tipo="erro"
              titulo={modo === 'recusar' ? 'Resposta não registrada' : modo === 'propor' ? 'Não proposto' : 'Não deu para aceitar'}
              mensagem={erro}
            />
          )}
          {semVaga && modo === 'aceitar' && (
            <p className="campo__ajuda">{`Não cabe como pedido: use Propor ${outraData}, acima, para sugerir ao tutor.`}</p>
          )}

          {modo === 'aceitar' && (
            <>
              {!estadia && (
                <fieldset className="pedido__grupo">
                  <legend>Quem faz</legend>
                  <ListaDeEscolhas
                    rotulo={(i) => (i === 0 ? 'Profissional' : `Profissional a mais ${i}`)}
                    rotuloMais="Adicionar profissional"
                    vazio="Sem profissional definido"
                    valores={equipe}
                    aoMudar={setEquipe}
                    grupos={[{ opcoes: profissionais }]}
                    maximo={5}
                  />
                </fieldset>
              )}

              <fieldset className="pedido__grupo">
                <legend>{estadia ? 'Vaga' : 'Onde e com o quê'}</legend>
                {principais.length > 0 ? (
                  <label className="admin__selecao">
                    {estadia ? 'Baia, quarto ou turma' : 'Sala'}
                    <select value={recursoId} onChange={(e) => setRecursoId(e.target.value)}>
                      <option value="">
                        {estadia
                          ? servico?.categoria === 'CRECHE'
                            ? 'Automático: a turma do pet ou a primeira com vaga'
                            : 'Automático: a primeira com vaga'
                          : 'Sem sala definida'}
                      </option>
                      {porTipo(principais).map((g) => (
                        <optgroup key={g.rotulo} label={g.rotulo}>
                          {g.opcoes.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.nome}
                              {r.capacidade > 1 ? ` (${r.capacidade} vagas)` : ''}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p className="campo__ajuda">{estadia ? 'Cadastre baias, quartos ou turmas em Hospedagem e creche.' : 'Nenhuma sala cadastrada.'}</p>
                )}
                {aMais.length > 0 && (
                  <ListaDeEscolhas
                    rotulo={(i) => `Recurso a mais ${i + 1}`}
                    rotuloMais="Adicionar recurso"
                    vazio="Escolha"
                    valores={outros}
                    aoMudar={setOutros}
                    grupos={porTipo(aMais)}
                    maximo={5}
                    todosRemoviveis
                  />
                )}
                {estadia && (
                  <p className="campo__ajuda">A estadia ocupa uma vaga, não a agenda da equipe. A entrada e a saída de fato ficam na Agenda.</p>
                )}
              </fieldset>

              {estadia && adicionais.length > 0 && (
                <fieldset className="pedido__grupo">
                  <legend>Durante a estadia</legend>
                  <p className="campo__ajuda">
                    O tutor pediu junto com a estadia; vocês escolhem quando fazer, enquanto o pet está aqui. Cada um entra na Agenda no
                    horário escolhido, com quem faz.
                  </p>
                  {adicionais.map((a, i) => (
                    <DuranteAEstadia
                      key={`${a.servicoId}-${i}`}
                      adicional={a}
                      dias={dias}
                      entrada={entrada}
                      saida={saida}
                      petId={s.petId}
                      profissionais={profissionais}
                      escolha={durante[i]}
                      aoMudar={(e) => setDurante(durante.map((x, j) => (j === i ? e : x)))}
                    />
                  ))}
                </fieldset>
              )}

              {!estadia && adicionais.length > 0 && (
                <fieldset className="pedido__grupo">
                  <legend>Serviços em seguida</legend>
                  {adicionais.map((a, i) => (
                    <label key={`${a.servicoId}-${i}`} className="admin__selecao">
                      {`Quem faz ${a.nome}`}
                      <select value={quemFaz[i] ?? ''} onChange={(e) => setQuemFaz(quemFaz.map((x, j) => (j === i ? e.target.value : x)))}>
                        <option value="">Sem profissional definido</option>
                        {profissionais.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="admin__acoes">
                <Botao carregando={enviando} disabled={faltaHorario} onClick={() => void aceitar()}>
                  {faltaHorario ? 'Escolha o horário dos serviços' : 'Aceitar pedido'}
                </Botao>
                <Botao variante="texto" onClick={() => setAberto(false)}>
                  Voltar
                </Botao>
              </div>
            </>
          )}

          {modo === 'propor' && (
            <div className="pedido__propor">
              <p className="solicitacoes__obs">
                O tutor pediu {comJanela ? diaCurto(s.dataHoraDesejada) : dataHora(s.dataHoraDesejada)}. Ele recebe a proposta no app e aceita
                ou recusa; até lá, fica reservado na agenda.
                {estadia && adicionais.length > 0 ? ' Os serviços durante a estadia mudam de dia junto, no mesmo horário.' : ''}
              </p>
              <Campo rotulo="Dia" type="date" min={diaLocal()} value={dia} onChange={(e) => setDia(e.target.value)} />
              {vagas === null ? (
                <p role="status">Procurando vagas…</p>
              ) : vagas.length === 0 ? (
                <Alerta tipo="info" titulo={comJanela ? 'Sem vaga neste dia' : 'Nenhum horário livre neste dia'} mensagem="Escolha outro dia." />
              ) : (
                <fieldset className="solicitacoes__vagas">
                  <legend>{comJanela ? 'Entrada' : 'Horários livres'}</legend>
                  {vagas.map((v) => (
                    <label key={v} className="filtros__chip" data-marcado={escolhida === v}>
                      <input type="radio" name={`vaga-${s.id}`} value={v} checked={escolhida === v} onChange={() => setEscolhida(v)} />
                      {comJanela ? `${diaCurto(v)}, a partir das ${hora(v)}` : hora(v)}
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="admin__acoes">
                <Botao carregando={enviando} disabled={!escolhida || faltaHorario} onClick={() => void aceitar(escolhida)}>
                  {escolhida ? `Propor ${comJanela ? diaCurto(escolhida) : dataHora(escolhida)}` : comJanela ? 'Escolha o dia' : 'Escolha um horário'}
                </Botao>
                <Botao variante="texto" onClick={() => setModo('aceitar')}>
                  Voltar
                </Botao>
              </div>
              {faltaHorario && (
                <p className="campo__ajuda">Antes, escolha em Aceitar o horário dos serviços durante a estadia.</p>
              )}
            </div>
          )}

          {modo === 'recusar' && (
            <form onSubmit={(e) => void recusar(e)} aria-label={`Recusar ${titulo}`} className="solicitacoes__recusa">
              <label htmlFor={`motivo-${s.id}`}>Motivo da recusa (vai para o tutor)</label>
              <textarea
                id={`motivo-${s.id}`}
                rows={3}
                maxLength={500}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex.: não temos horário nesse dia; sugerimos quinta às 10h."
              />
              {/* CT-41-02: sem motivo não há recusa. */}
              <div className="admin__acoes">
                <Botao type="submit" variante="perigo" carregando={enviando} disabled={motivo.trim().length < 3}>
                  Confirmar recusa
                </Botao>
                <Botao variante="texto" onClick={() => setModo('aceitar')}>
                  Voltar
                </Botao>
              </div>
            </form>
          )}
        </div>
      </Janela>
    </>
  );
}

/** Solicitações de agendamento dos tutores (UC-41): a empresa aceita ou recusa os pedidos. */
export function Solicitacoes() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const [status, setStatus] = useState<Status>('PENDENTE');
  const [lista, setLista] = useState<Solicitacao[] | null>(null);
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [recursos, setRecursos] = useState<RecursoOpcao[]>([]);
  const [servicos, setServicos] = useState<ServicoOpcao[]>([]);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [versao, setVersao] = useState(0);
  // Pedido novo do app aparece sem F5.
  useAtualizarSozinho(() => setVersao((v) => v + 1));

  useEffect(() => {
    if (!empresaId) return;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/funcionarios', caminho).catch(() => ({ data: undefined })),
      api.GET('/empresas/{empresaId}/recursos', caminho).catch(() => ({ data: undefined })),
      api.GET('/empresas/{empresaId}/servicos', caminho).catch(() => ({ data: undefined })),
    ]).then(([f, r, sv]) => {
      setProfissionais((f.data ?? []).filter((x) => x.ativo !== false).map((x) => ({ id: x.id!, nome: x.nome! })));
      setRecursos(
        (r.data ?? [])
          .filter((x) => x.ativo !== false)
          .map((x) => ({ id: x.id!, nome: x.nome, tipo: x.tipo, capacidade: x.capacidade ?? 1 })),
      );
      setServicos(
        (sv.data ?? []).map((x) => ({
          id: x.id!,
          categoria: x.categoria,
          cobranca: x.cobranca,
          horaEntrada: x.horaEntrada ?? undefined,
          horaSaida: x.horaSaida ?? undefined,
        })),
      );
    });
  }, [empresaId]);

  useEffect(() => {
    let ativo = true;
    void api.GET('/solicitacoes', { params: { query: { status } } }).then(({ data }) => {
      if (ativo) setLista(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [status, versao]);

  const paginas = usePaginacao(lista ?? [], status === 'PENDENTE' ? 10 : 20);

  function respondida(a: Aviso) {
    setAviso(a);
    setVersao((v) => v + 1);
  }

  return (
    <div className="pagina pagina--tela">
      <h1>Pedidos</h1>
      <Abas
        abas={(Object.keys(STATUS) as Status[]).map((s) => ({ chave: s, rotulo: STATUS[s] }))}
        ativa={status}
        aoMudar={(s) => {
          setAviso(null);
          setLista(null);
          setStatus(s);
        }}
        rotulo="Situação dos pedidos"
        id="pedidos"
      />
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {lista === null ? (
        <p role="status">Carregando…</p>
      ) : lista.length === 0 ? (
        <Alerta
          tipo="info"
          titulo={status === 'PENDENTE' ? 'Nenhum pedido esperando resposta' : `Nenhuma solicitação ${STATUS[status].toLowerCase()}`}
        />
      ) : status === 'PENDENTE' ? (
        <div className="solicitacoes preenche preenche--rola" id="pedidos-painel" role="tabpanel" aria-labelledby="pedidos-aba-PENDENTE">
          {paginas.itens.map((s) => (
            <Pedido key={s.id} s={s} profissionais={profissionais} recursos={recursos} servicos={servicos} aoResponder={respondida} />
          ))}
        </div>
      ) : (
        <div
          className="logs__tabela preenche preenche--rola"
          id="pedidos-painel"
          role="tabpanel"
          aria-labelledby={`pedidos-aba-${status}`}
          tabIndex={0}
        >
        <table>
          <thead>
            <tr>
              <th scope="col">Data desejada</th>
              <th scope="col">Serviço</th>
              <th scope="col">Pet</th>
              <th scope="col">Tutor</th>
              {status === 'RECUSADA' && <th scope="col">Motivo</th>}
            </tr>
          </thead>
          <tbody>
            {paginas.itens.map((s) => (
              <tr key={s.id}>
                <td>{dataHora(s.dataHoraDesejada)}</td>
                <td>
                  {s.servico}
                  {s.adicionais?.length ? ` + ${s.adicionais.map((a) => a.nome).join(' + ')}` : ''}
                  {s.diarias ? ` · ${s.diarias} ${s.diarias === 1 ? 'diária' : 'diárias'}` : ''}
                </td>
                <td>{s.pet}</td>
                <td>{s.tutor}</td>
                {status === 'RECUSADA' && <td>{s.motivoRecusa}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      {lista && (
        <Paginacao
          pagina={paginas.pagina}
          total={paginas.total}
          quantidade={paginas.quantidade}
          aoMudar={paginas.setPagina}
          rotulo="Páginas de pedidos"
        />
      )}
    </div>
  );
}
