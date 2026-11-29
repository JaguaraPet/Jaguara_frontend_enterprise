import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { marcarMudanca, SEM_RECARREGAR } from '../../layout/EmJanela';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { ListaDeEscolhas } from './EscolhasDoAgendamento';
import { serveParaEstadia, TIPOS_RECURSO } from './itensCatalogo';
import type { TipoRecurso } from './itensCatalogo';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/admin.css';
import './novo-agendamento.css';
import { Icone } from '../../componentes/Icone';

type Pet = components['schemas']['PetVinculado'];
type Servico = components['schemas']['Servico'];
interface Opcao {
  id: string;
  nome: string;
}
/** O que já estava escolhido quando a pessoa foi cadastrar o pet (UC-39 FA7). */
interface Rascunho {
  servicoId: string;
  data: string;
  profissionalId: string;
  recursoId: string;
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Agendar serviço pela empresa (UC-39, RN14, RN29): o tutor é avisado do horário marcado. */
export function NovoAgendamento() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const volta = useLocation().state as { aviso?: string; rascunho?: Rascunho } | null;
  const rascunho = volta?.rascunho;
  const avisoDaVolta = volta?.aviso;
  const [pets, setPets] = useState<Pet[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [recursos, setRecursos] = useState<(Opcao & { tipo: TipoRecurso; capacidade: number })[]>([]);
  /** Profissionais e recursos a mais, ocupados junto (cirurgia com anestesista, aparelho). */
  const [equipeExtra, setEquipeExtra] = useState<string[]>([]);
  const [recursosExtra, setRecursosExtra] = useState<string[]>([]);
  const [petId, setPetId] = useState('');
  const [servicoId, setServicoId] = useState(rascunho?.servicoId ?? '');
  const [data, setData] = useState(rascunho?.data ?? '');
  const [horarios, setHorarios] = useState<string[] | null>(null);
  const [inicio, setInicio] = useState('');
  const [profissionalId, setProfissionalId] = useState(rascunho?.profissionalId ?? '');
  const [recursoId, setRecursoId] = useState(rascunho?.recursoId ?? '');
  // Estadia (serviço por diária): quantas diárias; a vaga é conferida para todas.
  const [diarias, setDiarias] = useState('1');
  /** Serviços feitos em seguida, na mesma visita (banho, depois tosa), cada um com quem faz. */
  const [adicionais, setAdicionais] = useState<{ servicoId: string; profissionalId: string }[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [criado, setCriado] = useState<string | null>(null);
  const [carregou, setCarregou] = useState(false);

  useEffect(() => {
    if (!empresaId) return;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/pets-vinculados', caminho),
      api.GET('/empresas/{empresaId}/servicos', caminho),
      api.GET('/empresas/{empresaId}/funcionarios', caminho),
      api.GET('/empresas/{empresaId}/recursos', caminho),
    ]).then(([p, s, f, r]) => {
      setPets(p.data ?? []);
      setServicos((s.data ?? []).filter((x) => x.ativo !== false));
      setProfissionais((f.data ?? []).filter((x) => x.ativo !== false).map((x) => ({ id: x.id!, nome: x.nome! })));
      setRecursos(
        (r.data ?? [])
          .filter((x) => x.ativo !== false)
          .map((x) => ({ id: x.id!, nome: x.nome, tipo: x.tipo, capacidade: x.capacidade ?? 1 })),
      );
      setCarregou(true);
    });
  }, [empresaId]);

  // Todos os horários do dia e, à parte, os livres para o pet, o profissional e a sala escolhidos:
  // os outros aparecem como ocupados, sem dar para escolher.
  const [livres, setLivres] = useState<Set<string> | null>(null);
  const porDiaria = servicos.find((s) => s.id === servicoId)?.cobranca === 'POR_DIARIA';
  const numeroDiarias = Math.min(60, Math.max(1, Math.round(Number(diarias) || 1)));
  useEffect(() => {
    if (!servicoId || !data) return;
    let ativo = true;
    const extras = adicionais.filter((a) => a.servicoId).map((a) => a.servicoId);
    const filtrado = Boolean(petId || profissionalId || recursoId || porDiaria || extras.length);
    void Promise.all([
      api.GET('/servicos/{servicoId}/horarios-disponiveis', { params: { path: { servicoId }, query: { data } } }),
      filtrado
        ? api.GET('/servicos/{servicoId}/horarios-disponiveis', {
            params: {
              path: { servicoId },
              query: {
                data,
                ...(petId ? { petId } : {}),
                ...(profissionalId ? { profissionalId } : {}),
                ...(recursoId && !porDiaria ? { recursoId } : {}),
                ...(porDiaria ? { diarias: numeroDiarias } : {}),
                ...(!porDiaria && extras.length ? { adicionais: extras } : {}),
              },
            },
          })
        : Promise.resolve(null),
    ]).then(([todos, doFiltro]) => {
      if (!ativo) return;
      const lista = todos.data ?? [];
      setHorarios(lista);
      setLivres(new Set(doFiltro ? (doFiltro.data ?? []) : lista));
    });
    return () => {
      ativo = false;
    };
  }, [servicoId, data, petId, profissionalId, recursoId, porDiaria, numeroDiarias, adicionais]);

  // O horário escolhido ficou ocupado para a nova escolha (outro profissional, outra sala): desmarca.
  useEffect(() => {
    if (inicio && livres && !livres.has(inicio)) setInicio('');
  }, [livres, inicio]);

  function escolherServico(id: string) {
    setServicoId(id);
    setHorarios(null);
    setInicio('');
  }

  function escolherData(valor: string) {
    setData(valor);
    setHorarios(null);
    setInicio('');
  }

  async function agendar(evento: FormEvent) {
    evento.preventDefault();
    if (!inicio) {
      setErro('Escolha um horário livre.');
      return;
    }
    setErro(null);
    setSalvando(true);
    const { error } = await api.POST('/agendamentos', {
      body: {
        petId,
        servicoId,
        dataHoraInicio: inicio,
        // Estadia ocupa uma vaga, não a agenda da equipe: sem profissional.
        profissionalId: (!porDiaria && profissionalId) || undefined,
        recursoId: recursoId || undefined,
        ...(!porDiaria && equipeExtra.some(Boolean) ? { profissionaisExtras: equipeExtra.filter(Boolean) } : {}),
        ...(recursosExtra.some(Boolean) ? { recursosExtras: recursosExtra.filter(Boolean) } : {}),
        ...(porDiaria ? { diarias: numeroDiarias } : {}),
        ...(!porDiaria && adicionais.some((a) => a.servicoId)
          ? {
              adicionais: adicionais
                .filter((a) => a.servicoId)
                .map((a) => ({ servicoId: a.servicoId, profissionalId: a.profissionalId || undefined })),
            }
          : {}),
      },
    });
    setSalvando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    // Fechar pelo X ou por Voltar também mostra o agendamento novo na agenda, sem recarregar a página.
    marcarMudanca();
    const pet = pets.find((p) => p.id === petId)?.nome ?? 'o pet';
    setCriado(
      porDiaria
        ? `${pet}, entrada ${servicos.find((x) => x.id === servicoId)?.horaEntrada ? 'a partir das' : 'às'} ${hora(inicio)} de ${new Date(inicio).toLocaleDateString('pt-BR')}, ${numeroDiarias} ${numeroDiarias === 1 ? 'diária' : 'diárias'}`
        : `${pet} às ${hora(inicio)} de ${new Date(inicio).toLocaleDateString('pt-BR')}${
            extrasEscolhidos > 0 ? ` e mais ${extrasEscolhidos} ${extrasEscolhidos === 1 ? 'serviço' : 'serviços'} em seguida` : ''
          }`,
    );
  }

  const servico = servicos.find((s) => s.id === servicoId);
  // Na estadia, as vagas (baia, quarto, turma); no atendimento, as salas. O resto entra "a mais".
  const porTipo = (lista: typeof recursos) =>
    TIPOS_RECURSO.map((t) => ({ rotulo: t.rotulo, opcoes: lista.filter((r) => r.tipo === t.valor) })).filter((g) => g.opcoes.length > 0);
  const principais = porDiaria ? recursos.filter(serveParaEstadia) : recursos.filter((r) => r.tipo === 'SALA');
  const aMais = recursos.filter((r) => r.id !== recursoId && (porDiaria ? !serveParaEstadia(r) : true));
  const comJanela = porDiaria && !!servico?.horaEntrada;
  const extrasEscolhidos = adicionais.filter((a) => a.servicoId).length;
  // Duração da visita inteira: o serviço e os que vêm em seguida.
  const duracaoVisita =
    (servico?.duracaoMinutos ?? 0) +
    adicionais.reduce((t, a) => t + (servicos.find((s) => s.id === a.servicoId)?.duracaoMinutos ?? 0), 0);

  /** Vai cadastrar o pet e volta com o que já foi escolhido (UC-39 FA7). */
  const cadastrarPet = (
    <Link
      className="botao-link"
      to="/pets/novo"
      state={{
        voltar: '/agenda/novo',
        rotuloVoltar: 'Voltar para o agendamento',
        rascunho: { servicoId, data, profissionalId, recursoId } satisfies Rascunho,
      }}
    >
      <Icone nome="plus" tamanho={18} />
      Cadastrar pet
    </Link>
  );

  if (criado) {
    return (
      <div className="pagina pagina--formulario">
        <h1>Novo agendamento</h1>
        <Alerta tipo="sucesso" titulo="Agendamento criado" mensagem={`${criado}. O tutor foi avisado.`} />
        <p className="admin__acoes">
          <Link className="botao-link" to="/agenda" state={{ recarregar: true }}>Ver a agenda</Link>
          <Botao variante="texto" onClick={() => setCriado(null)}>
            Agendar outro
          </Botao>
        </p>
      </div>
    );
  }

  return (
    <div className="pagina pagina--formulario">
      <p>
        <Link className="botao-link botao-link--discreto" to="/agenda" state={SEM_RECARREGAR}><Icone nome="arrow-left" tamanho={18} />Voltar para a agenda</Link>
      </p>
      <h1>Novo agendamento</h1>
      {erro && <Alerta tipo="erro" titulo="Agendamento não criado" mensagem={erro} />}
      {avisoDaVolta && <Alerta tipo="sucesso" titulo={avisoDaVolta} mensagem="Escolha o pet na lista para continuar." />}

      {!carregou ? (
        <p role="status">Carregando…</p>
      ) : servicos.length === 0 ? (
        <div className="novo-agendamento__falta">
          <Alerta
            tipo="alerta"
            titulo="Nenhum serviço ativo"
            mensagem="Para agendar, cadastre ou reative um serviço no catálogo."
          />
          <p className="admin__acoes">
            <Link className="botao-link botao-link--primaria" to="/catalogo/servicos/novo">
              Cadastrar serviço
            </Link>
            <Link className="botao-link botao-link--discreto" to="/catalogo">
              Ver o catálogo
            </Link>
          </p>
        </div>
      ) : pets.length === 0 ? (
        <div className="novo-agendamento__falta">
          <Alerta
            tipo="info"
            titulo="Nenhum pet vinculado"
            mensagem="A empresa agenda pets de clientes ou que os tutores compartilharam com ela. Cadastre o pet do cliente para continuar."
          />
          <p className="admin__acoes">{cadastrarPet}</p>
        </div>
      ) : (
        <Cartao titulo="Dados do agendamento">
          <form className="novo-agendamento" onSubmit={agendar} aria-label="Novo agendamento">
            <label className="admin__selecao">
              Pet
              <select value={petId} onChange={(e) => setPetId(e.target.value)} required>
                <option value="">Escolha</option>
                {pets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} ({p.especie})
                  </option>
                ))}
              </select>
            </label>
            <p className="novo-agendamento__atalho">O pet não está na lista? {cadastrarPet}</p>
            <label className="admin__selecao">
              Serviço
              <select value={servicoId} onChange={(e) => escolherServico(e.target.value)} required>
                <option value="">Escolha</option>
                {servicos.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome} · {reais(s.preco)}
                    {s.cobranca === 'POR_DIARIA' ? ' por diária' : ` · ${s.duracaoMinutos} min`}
                  </option>
                ))}
              </select>
            </label>
            <Campo
              rotulo={porDiaria ? 'Dia da entrada' : 'Data'}
              type="date"
              value={data}
              onChange={(e) => escolherData(e.target.value)}
              required
            />
            {porDiaria && (
              <Campo
                rotulo="Diárias"
                type="number"
                min={1}
                max={60}
                value={diarias}
                onChange={(e) => setDiarias(e.target.value)}
                ajuda={
                  servico && servico.preco > 0
                    ? `Total: ${reais(servico.preco * numeroDiarias)} (ou pelo pacote de diárias do pet, se ele tiver). A vaga é conferida para todas as diárias.`
                    : 'A vaga é conferida para todas as diárias.'
                }
              />
            )}
            {!porDiaria && profissionais.length > 0 && (
              <ListaDeEscolhas
                rotulo={(i) => (i === 0 ? 'Profissional (opcional)' : `Profissional a mais ${i}`)}
                rotuloMais="Adicionar profissional"
                vazio="Sem preferência"
                valores={[profissionalId, ...equipeExtra]}
                aoMudar={(v) => {
                  setProfissionalId(v[0] ?? '');
                  setEquipeExtra(v.slice(1));
                }}
                grupos={[{ opcoes: profissionais }]}
                maximo={5}
              />
            )}
            {principais.length > 0 && (
              <label className="admin__selecao">
                {porDiaria ? 'Baia, quarto ou turma (opcional)' : 'Sala (opcional)'}
                <select value={recursoId} onChange={(e) => setRecursoId(e.target.value)}>
                  <option value="">
                    {porDiaria
                      ? servico?.categoria === 'CRECHE'
                        ? 'Automático: a turma do pet ou a primeira com vaga'
                        : 'Automático: a primeira com vaga'
                      : 'Nenhuma'}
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
            )}
            {aMais.length > 0 && (
              <ListaDeEscolhas
                rotulo={(i) => `Recurso a mais ${i + 1}`}
                rotuloMais="Adicionar recurso (equipamento, veículo…)"
                vazio="Escolha"
                valores={recursosExtra}
                aoMudar={setRecursosExtra}
                grupos={porTipo(aMais)}
                maximo={5}
                todosRemoviveis
              />
            )}

            {servicoId && !porDiaria && (
              <fieldset className="novo-agendamento__visita">
                <legend>Mais serviços na mesma visita (opcional)</legend>
                {adicionais.map((a, i) => (
                  <div key={i} className="novo-agendamento__adicional">
                    <label className="admin__selecao">
                      {`Em seguida (${i + 2}º)`}
                      <select
                        value={a.servicoId}
                        onChange={(e) =>
                          setAdicionais(adicionais.map((x, j) => (j === i ? { ...x, servicoId: e.target.value } : x)))
                        }
                      >
                        <option value="">Escolha o serviço</option>
                        {servicos
                          .filter((s) => s.id !== servicoId && s.cobranca !== 'POR_DIARIA' && s.ativo !== false)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nome} ({s.duracaoMinutos} min)
                            </option>
                          ))}
                      </select>
                    </label>
                    {profissionais.length > 0 && (
                      <label className="admin__selecao">
                        Quem faz
                        <select
                          value={a.profissionalId}
                          onChange={(e) =>
                            setAdicionais(adicionais.map((x, j) => (j === i ? { ...x, profissionalId: e.target.value } : x)))
                          }
                        >
                          <option value="">Sem preferência</option>
                          {profissionais.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <Botao variante="texto" icone="close" onClick={() => setAdicionais(adicionais.filter((_, j) => j !== i))}>
                      Tirar
                    </Botao>
                  </div>
                ))}
                {adicionais.length < 5 && (
                  <Botao variante="secundaria" icone="plus" onClick={() => setAdicionais([...adicionais, { servicoId: '', profissionalId: '' }])}>
                    Adicionar serviço em seguida
                  </Botao>
                )}
              </fieldset>
            )}

            {servicoId && data && (
              <fieldset className="novo-agendamento__horarios">
                <legend>
                  {comJanela
                    ? `Entrada (a partir das ${servico?.horaEntrada}; saída até as ${servico?.horaSaida})`
                    : porDiaria
                      ? 'Horário de entrada'
                      : `Horário${servico ? ` (${duracaoVisita} min${extrasEscolhidos ? ', a visita inteira' : ''})` : ''}`}
                </legend>
                {horarios === null ? (
                  <p role="status">Buscando horários…</p>
                ) : horarios.length === 0 || livres?.size === 0 ? (
                  <p>
                    {porDiaria
                      ? 'Sem vaga para todas as diárias a partir desta data.'
                      : `Nenhum horário livre nesta data${profissionalId || recursoId ? ' para essa escolha' : ''}.`}
                  </p>
                ) : (
                  horarios.map((h) => {
                    const ocupado = livres ? !livres.has(h) : false;
                    return (
                      <label
                        key={h}
                        className={
                          ocupado
                            ? 'novo-agendamento__horario--ocupado'
                            : h === inicio
                              ? 'novo-agendamento__horario--escolhido'
                              : undefined
                        }
                        title={ocupado ? 'Ocupado para o pet, o profissional ou a sala escolhidos' : undefined}
                      >
                        <input
                          type="radio"
                          name="horario"
                          value={h}
                          checked={h === inicio}
                          disabled={ocupado}
                          onChange={() => setInicio(h)}
                        />
                        <span className="novo-agendamento__hora">{comJanela ? `A partir das ${hora(h)}` : hora(h)}</span>
                        {ocupado && <span className="novo-agendamento__ocupado">Ocupado</span>}
                      </label>
                    );
                  })
                )}
              </fieldset>
            )}

            <div className="admin__acoes">
              <Botao type="submit" carregando={salvando}>
                Agendar
              </Botao>
            </div>
          </form>
        </Cartao>
      )}
    </div>
  );
}
