import { useEffect, useState, useRef } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Abas } from '../../componentes/Abas';
import { Alerta, Botao, Campo } from '../../componentes';
import { BotoesExportar } from '../../componentes/BotoesExportar';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/admin.css';
import '../admin/logs.css';
import './indicadores.css';
import './pagamentos.css';
import { alvoDaConta, METODO, reais, SITUACAO_CONTA, TIPO_CONTA } from './contas';
import type { AlvoConta, Conta } from './contas';
import { RecebimentoDireto } from './RecebimentoDireto';
import { RecebimentoNoLocal } from './RecebimentoNoLocal';
import { RespostaReembolso } from './RespostaReembolso';
import { useAtualizarSozinho } from '../../tempo-real/useAtualizarSozinho';

type Pagamento = components['schemas']['PagamentoDetalhado'];
type Status = '' | 'ACEITO' | 'PENDENTE' | 'RECUSADO' | 'CANCELADO';
type Aba = 'recebidos' | 'receber' | 'local';

const STATUS: Record<string, string> = {
  ACEITO: 'Confirmado',
  PENDENTE: 'Aguardando',
  RECUSADO: 'Recusado',
  CANCELADO: 'Cancelado',
};
const REEMBOLSO: Record<string, string> = {
  EM_ANALISE: 'Reembolso pedido',
  APROVADO: 'Reembolso aprovado',
  NEGADO: 'Reembolso negado',
};

const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
const hojeIso = () => new Date().toISOString().slice(0, 10);

/**
 * Pagamentos da empresa (UC-45) em três abas: os recebidos (pelo app e no local), o que falta
 * receber (atendimentos, pedidos e pacotes sem pagamento, com o "Recebi no local") e o relatório
 * dos recebidos no local, com quem marcou e a prova. Os filtros aplicam sozinhos.
 */
export function Pagamentos() {
  const usuario = useUsuario();
  const podeRegistrar = usuario?.permissoes.includes('pagamento:registrar') ?? false;
  const [aba, setAba] = useState<Aba>(() =>
    new URLSearchParams(window.location.search).get('aba') === 'receber' ? 'receber' : 'recebidos',
  );
  const [busca, setBusca] = useState('');
  const [meio, setMeio] = useState('');
  const [status, setStatus] = useState<Status>('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [lista, setLista] = useState<Pagamento[] | null>(null);
  const [contas, setContas] = useState<Conta[] | null>(null);
  const [erro, setErro] = useState(false);
  const [versao, setVersao] = useState(0);
  // Pagamento feito pelo app aparece sem F5.
  useAtualizarSozinho(() => setVersao((v) => v + 1));
  const filtroAnterior = useRef('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [recebendo, setRecebendo] = useState<{ alvo: AlvoConta; descricao: string; saldo: number } | null>(null);
  const [reembolsoDe, setReembolsoDe] = useState<Pagamento | null>(null);

  // Recebidos e recebidos no local: o servidor filtra situação e período; o resto filtra na tela.
  useEffect(() => {
    if (aba === 'receber') return;
    let ativo = true;
    // "Carregando" só quando muda o filtro; a atualização automática troca a lista sem piscar.
    const filtro = [aba, status, de, ate].join('|');
    if (filtro !== filtroAnterior.current) setLista(null);
    filtroAnterior.current = filtro;
    void api
      .GET('/pagamentos', {
        params: {
          query: {
            ...(status ? { status } : {}),
            ...(de ? { de } : {}),
            ...(ate ? { ate } : {}),
            ...(aba === 'local' ? { noLocal: true } : {}),
          },
        },
      })
      .then(({ data: d, error }) => {
        if (!ativo) return;
        setErro(!!error);
        setLista(d ?? []);
      });
    return () => {
      ativo = false;
    };
  }, [aba, status, de, ate, versao]);

  useEffect(() => {
    let ativo = true;
    void api.GET('/contas').then(({ data: d }) => {
      if (ativo) setContas(d ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  function limpar() {
    setBusca('');
    setMeio('');
    setStatus('');
    setDe('');
    setAte('');
  }

  const termo = busca.trim().toLowerCase();
  const casa = (...valores: (string | undefined)[]) => !termo || valores.some((v) => v?.toLowerCase().includes(termo));
  const filtrados = (lista ?? []).filter((p) => (!meio || p.metodo === meio) && casa(p.contraparte, p.descricao, p.pet, p.registradoPor));
  const abertas = (contas ?? []).filter((c) => casa(c.cliente, c.descricao, c.pet));
  const confirmados = (lista ?? []).filter((p) => p.status === 'ACEITO');
  const total = confirmados.reduce((t, p) => t + p.valor, 0);
  const aReceber = (contas ?? []).reduce((t, c) => t + c.saldo, 0);
  const pedidosReembolso = (lista ?? []).filter((p) => p.reembolso?.status === 'EM_ANALISE').length;
  const paginasPagamentos = usePaginacao(filtrados, 25);
  const paginasContas = usePaginacao(abertas, 25);
  const temFiltro = !!(busca || meio || status || de || ate);

  async function verComprovante(id: string) {
    const { data: d } = await api.GET('/pagamentos/{pagamentoId}/comprovante', { params: { path: { pagamentoId: id } } });
    if (d?.url) window.open(d.url, '_blank', 'noopener');
  }

  const filtros = (
    <div className="pagamentos__filtros" role="group" aria-label="Filtros (aplicam na hora)">
      <Campo rotulo="Buscar por tutor, serviço ou pet" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {aba === 'recebidos' && (
        <label className="admin__selecao">
          Situação
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            <option value="">Todas</option>
            {Object.entries(STATUS).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
      )}
      {aba !== 'receber' && (
        <>
          <label className="admin__selecao">
            Meio
            <select value={meio} onChange={(e) => setMeio(e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(METODO).map(([valor, rotulo]) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </select>
          </label>
          <Campo rotulo="De" type="date" value={de} max={ate || hojeIso()} onChange={(e) => setDe(e.target.value)} />
          <Campo rotulo="Até" type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} />
        </>
      )}
      {temFiltro && (
        <Botao variante="texto" onClick={limpar}>
          Limpar filtros
        </Botao>
      )}
    </div>
  );

  return (
    <div className="pagina pagina--tela">
      <div className="pagamentos__topo">
        <h1>Pagamentos</h1>
        {/* O total fica sempre no lugar (invisível enquanto carrega), para o topo não mudar de altura ao trocar de aba. */}
        {aba === 'receber' ? (
          <p className="pagamentos__total" style={contas ? undefined : { visibility: 'hidden' }}>
            <span>Falta receber</span>
            <strong>{reais(contas ? aReceber : 0)}</strong>
            <small>{contas?.length === 1 ? '1 conta em aberto' : `${contas?.length ?? 0} contas em aberto`}</small>
          </p>
        ) : (
          <p className="pagamentos__total" style={lista ? undefined : { visibility: 'hidden' }}>
            <span>{aba === 'local' ? 'Recebido no local' : 'Recebido no filtro'}</span>
            <strong>{reais(lista ? total : 0)}</strong>
            <small>{confirmados.length === 1 ? '1 pagamento confirmado' : `${confirmados.length} pagamentos confirmados`}</small>
          </p>
        )}
      </div>
      <div className="pagamentos__barra">
        <Abas
          id="pagamentos"
          rotulo="Partes dos pagamentos"
          abas={[
            { chave: 'recebidos', rotulo: 'Recebidos' },
            { chave: 'receber', rotulo: contas && contas.length > 0 ? `A receber (${contas.length})` : 'A receber' },
            { chave: 'local', rotulo: 'Recebidos no local' },
          ]}
          ativa={aba}
          aoMudar={(a) => {
            setAba(a);
            setAviso(null);
          }}
        />
        <BotoesExportar
          arquivo={`pagamentos-${aba === 'receber' ? 'a-receber' : aba === 'local' ? 'no-local' : 'recebidos'}-${hojeIso()}`}
          aba={aba === 'receber' ? 'A receber' : aba === 'local' ? 'Recebidos no local' : 'Recebidos'}
          desabilitado={aba === 'receber' ? abertas.length === 0 : filtrados.length === 0}
          cabecalho={
            aba === 'receber'
              ? ['Data', 'Tipo', 'Cliente', 'Pet', 'Descrição', 'Total', 'Pago', 'Falta']
              : ['Data', 'Tutor', 'Serviço', 'Pet', 'Valor', 'Meio', 'Situação', 'Confirmado em', 'Registrado por', 'Justificativa']
          }
          linhas={() =>
            aba === 'receber'
              ? abertas.map((c) => [data(c.data), TIPO_CONTA[c.tipo], c.cliente, c.pet, c.descricao, c.total, c.pago, c.saldo])
              : filtrados.map((p) => [
                  dataHora(p.dataHora),
                  p.contraparte,
                  p.descricao,
                  p.pet,
                  p.valor,
                  METODO[p.metodo] ?? p.metodo,
                  p.noLocal ? 'No local' : (STATUS[p.status] ?? p.status),
                  p.dataConfirmacao ? dataHora(p.dataConfirmacao) : '',
                  p.registradoPor,
                  p.justificativa,
                ])
          }
        />
      </div>
      {/* Abaixo das abas: o que só existe numa aba não empurra as abas ao trocar. */}
      {aba === 'recebidos' && <RecebimentoDireto />}
      {filtros}

      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}
      {erro && aba !== 'receber' && <Alerta tipo="erro" titulo="Não foi possível carregar os pagamentos" />}
      {aba === 'recebidos' && pedidosReembolso > 0 && (
        <Alerta
          tipo="alerta"
          titulo={pedidosReembolso === 1 ? '1 pedido de reembolso para analisar' : `${pedidosReembolso} pedidos de reembolso para analisar`}
          mensagem="Use Responder na linha do pagamento: aprovado, o Mercado Pago devolve o valor (se foi pago pelo app) ou a equipe devolve no local; negado, o tutor recebe a explicação."
        />
      )}

      <div id="pagamentos-painel" role="tabpanel" aria-labelledby={`pagamentos-aba-${aba}`} className="preenche pagamentos__painel">
        {aba === 'receber' ? (
          contas === null ? (
            <p role="status">Carregando…</p>
          ) : abertas.length === 0 ? (
            <Alerta tipo="sucesso" titulo={contas.length === 0 ? 'Nada a receber: tudo pago' : 'Nenhuma conta com essa busca'} />
          ) : (
            <>
              <div className="logs__tabela preenche preenche--rola" role="region" aria-label="Contas a receber" tabIndex={0}>
                <table className="tabela-responsiva">
                  <thead>
                    <tr>
                      <th scope="col">Data</th>
                      <th scope="col">Cliente</th>
                      <th scope="col">Descrição</th>
                      <th scope="col">Total</th>
                      <th scope="col">Falta</th>
                      <th scope="col">Situação</th>
                      {podeRegistrar && <th scope="col">Ações</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {paginasContas.itens.map((c) => (
                      <tr key={`${c.tipo}-${c.id}`}>
                        <td>{data(c.data)}</td>
                        <td>
                          {c.cliente ?? 'Cliente sem cadastro'}
                          {c.pet ? ` · ${c.pet}` : ''}
                        </td>
                        <td>
                          {c.descricao}
                          <span className="pagamentos__tipo">{TIPO_CONTA[c.tipo]}</span>
                        </td>
                        <td>{reais(c.total)}</td>
                        <td>
                          <strong>{reais(c.saldo)}</strong>
                        </td>
                        <td>
                          <span className={`conta-situacao conta-situacao--${c.situacao.toLowerCase()}`}>{SITUACAO_CONTA[c.situacao]}</span>
                        </td>
                        {podeRegistrar && (
                          <td className="admin__acoes">
                            <Botao
                              variante="texto"
                              className="botao--compacto"
                              icone="cash-multiple"
                              onClick={() => setRecebendo({ alvo: alvoDaConta(c), descricao: c.descricao, saldo: c.saldo })}
                            >
                              Recebi no local
                            </Botao>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paginacao
                pagina={paginasContas.pagina}
                total={paginasContas.total}
                quantidade={paginasContas.quantidade}
                aoMudar={paginasContas.setPagina}
                rotulo="Páginas das contas a receber"
              />
            </>
          )
        ) : lista === null ? (
          <p role="status">Carregando…</p>
        ) : filtrados.length === 0 ? (
          <Alerta
            tipo="info"
            titulo={aba === 'local' ? 'Nenhum recebimento no local no filtro' : 'Nenhum pagamento encontrado para o filtro selecionado'}
          />
        ) : (
          <>
            <div className="logs__tabela preenche preenche--rola" role="region" aria-label="Pagamentos recebidos" tabIndex={0}>
              <table className="tabela-responsiva">
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    <th scope="col">Tutor</th>
                    <th scope="col">Serviço</th>
                    <th scope="col">Valor</th>
                    <th scope="col">Meio</th>
                    <th scope="col">{aba === 'local' ? 'Registrado por' : 'Situação'}</th>
                    {aba === 'local' && <th scope="col">Prova</th>}
                  </tr>
                </thead>
                <tbody>
                  {paginasPagamentos.itens.map((p) => (
                    <tr key={p.id}>
                      <td>{dataHora(p.dataHora)}</td>
                      <td>{p.contraparte}</td>
                      <td>
                        {p.descricao}
                        {p.pet ? ` · ${p.pet}` : ''}
                      </td>
                      <td>{reais(p.valor)}</td>
                      <td>
                        <span className={`pagamentos__meio pagamentos__meio--${p.metodo.toLowerCase()}`}>{METODO[p.metodo] ?? p.metodo}</span>
                      </td>
                      <td>
                        {aba === 'local' ? (
                          p.registradoPor
                        ) : (
                          <>
                            {p.noLocal ? 'Recebido no local' : (STATUS[p.status] ?? p.status)}
                            {p.status === 'ACEITO' && p.dataConfirmacao && !p.noLocal && (
                              <span className="pagamentos__quando"> em {data(p.dataConfirmacao)}</span>
                            )}
                            {p.reembolso && (
                              <>
                                {' · '}
                                <span title={p.reembolso.resposta ? `${p.reembolso.motivo} · Resposta: ${p.reembolso.resposta}` : p.reembolso.motivo}>
                                  {REEMBOLSO[p.reembolso.status ?? ''] ?? p.reembolso.status}
                                </span>
                                {p.podeResponderReembolso && (
                                  <Botao variante="secundaria" className="botao--compacto pagamentos__responder" onClick={() => setReembolsoDe(p)}>
                                    Responder
                                  </Botao>
                                )}
                              </>
                            )}
                          </>
                        )}
                      </td>
                      {aba === 'local' && (
                        <td>
                          <span className="pagamentos__prova">
                            {p.temComprovante && (
                              <Botao variante="texto" className="botao--compacto" icone="file-document-outline" onClick={() => void verComprovante(p.id)}>
                                Ver comprovante
                              </Botao>
                            )}
                            {p.justificativa && <span>{p.justificativa}</span>}
                          </span>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacao
              pagina={paginasPagamentos.pagina}
              total={paginasPagamentos.total}
              quantidade={paginasPagamentos.quantidade}
              aoMudar={paginasPagamentos.setPagina}
              rotulo="Páginas de pagamentos"
            />
          </>
        )}
      </div>

      <RespostaReembolso
        key={reembolsoDe?.id ?? 'nenhum'}
        pagamento={reembolsoDe}
        aoFechar={() => setReembolsoDe(null)}
        aoResponder={(texto) => {
          setReembolsoDe(null);
          setAviso(texto);
          setVersao((v) => v + 1);
        }}
      />
      <RecebimentoNoLocal
        alvo={recebendo?.alvo ?? null}
        descricao={recebendo?.descricao ?? ''}
        saldo={recebendo?.saldo ?? 0}
        aoFechar={() => setRecebendo(null)}
        aoRegistrar={(texto) => {
          setRecebendo(null);
          setAviso(texto);
          setVersao((v) => v + 1);
        }}
      />
    </div>
  );
}
