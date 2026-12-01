import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Abas } from '../../componentes/Abas';
import { Alerta, Botao, Campo, Dialogo, Icone } from '../../componentes';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import '../admin/admin.css';
import '../admin/logs.css';
import './pagamentos.css';
import './vendas.css';
import { reais, SITUACAO_CONTA } from './contas';
import type { Produto } from './itensCatalogo';
import { RecebimentoNoLocal } from './RecebimentoNoLocal';
import { useAtualizarSozinho } from '../../tempo-real/useAtualizarSozinho';

type Pedido = components['schemas']['Pedido'];
type Status = Pedido['status'];
type Cliente = components['schemas']['Cliente'];

const ABAS = [
  { chave: 'RESERVADO', rotulo: 'Novos' },
  { chave: 'SEPARADO', rotulo: 'Separados' },
  { chave: 'ENTREGUE', rotulo: 'Entregues' },
  { chave: 'CANCELADO', rotulo: 'Cancelados' },
] as const;

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Vendas da loja: as reservas que os tutores fazem no app (retirar ou a loja entregar) e a venda
 * no balcão. A equipe separa, entrega ou cancela, e registra o pagamento no local. Não é
 * marketplace: cada pedido é de uma loja só, e a entrega é sempre da própria loja.
 */
export function Vendas() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeRegistrar = usuario?.permissoes.includes('pagamento:registrar') ?? false;
  const [aba, setAba] = useState<Status>('RESERVADO');
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [busca, setBusca] = useState('');
  const [versao, setVersao] = useState(0);
  // Reserva nova do app aparece sem F5.
  useAtualizarSozinho(() => setVersao((v) => v + 1));
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string } | null>(null);
  const [cancelando, setCancelando] = useState<Pedido | null>(null);
  const [motivo, setMotivo] = useState('');
  const [recebendo, setRecebendo] = useState<Pedido | null>(null);
  const [balcao, setBalcao] = useState(false);
  const [enviando, setEnviando] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    void api.GET('/pedidos').then(({ data }) => {
      if (ativo) setPedidos(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  const termo = busca.trim().toLowerCase();
  const daAba = (pedidos ?? []).filter(
    (p) =>
      p.status === aba &&
      (!termo || [p.codigo, p.cliente, p.pet, ...p.itens.map((i) => i.nome)].some((v) => v?.toLowerCase().includes(termo))),
  );
  const paginas = usePaginacao(daAba, 20);
  const contar = (s: Status) => (pedidos ?? []).filter((p) => p.status === s).length;

  async function mudar(p: Pedido, status: 'SEPARADO' | 'ENTREGUE' | 'CANCELADO', motivoTexto?: string) {
    setEnviando(p.id);
    const { error } = await api.POST('/pedidos/{pedidoId}/status', {
      params: { path: { pedidoId: p.id } },
      body: { status, ...(motivoTexto?.trim() ? { motivo: motivoTexto.trim() } : {}) },
    });
    setEnviando(null);
    if (error) {
      setAviso({ tipo: 'erro', titulo: mensagemDoErro(error) });
      return;
    }
    setAviso({
      tipo: 'sucesso',
      titulo:
        status === 'SEPARADO'
          ? `Pedido ${p.codigo} separado. ${p.cliente ?? 'O tutor'} foi avisado no app.`
          : status === 'ENTREGUE'
            ? `Pedido ${p.codigo} entregue.`
            : `Pedido ${p.codigo} cancelado. O estoque voltou.`,
    });
    setCancelando(null);
    setMotivo('');
    setVersao((v) => v + 1);
  }

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <div>
          <h1>Vendas</h1>
          <p className="pagina__descricao">
            Reservas de produtos feitas pelos tutores no app e vendas no balcão. A entrega, quando existe, é sempre da própria loja.
          </p>
        </div>
        <Botao icone="plus" onClick={() => setBalcao(true)}>
          Venda no balcão
        </Botao>
      </div>
      <Abas
        id="vendas"
        rotulo="Situação dos pedidos"
        abas={ABAS.map((a) => ({ chave: a.chave, rotulo: contar(a.chave) ? `${a.rotulo} (${contar(a.chave)})` : a.rotulo }))}
        ativa={aba}
        aoMudar={(a) => {
          setAba(a);
          setAviso(null);
        }}
      />
      <div className="pagamentos__filtros">
        <Campo rotulo="Buscar por código, cliente, pet ou produto" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} />}

      <div id="vendas-painel" role="tabpanel" aria-labelledby={`vendas-aba-${aba}`} className="preenche preenche--rola">
        {pedidos === null ? (
          <p role="status">Carregando…</p>
        ) : daAba.length === 0 ? (
          <Alerta
            tipo="info"
            titulo={aba === 'RESERVADO' ? 'Nenhum pedido novo' : 'Nenhum pedido aqui'}
            mensagem={aba === 'RESERVADO' ? 'Quando um tutor reservar um produto no app, ele aparece aqui e a loja recebe o aviso.' : undefined}
          />
        ) : (
          <ul className="vendas__lista">
            {paginas.itens.map((p) => (
              <li key={p.id} className="vendas__pedido">
                <div className="vendas__cabeca">
                  <strong className="vendas__codigo">{p.codigo}</strong>
                  <span>{quando(p.criadoEm)}</span>
                  <span className="vendas__entrega">
                    <Icone nome={p.entrega === 'RETIRADA' ? 'storefront-outline' : 'truck-delivery-outline'} tamanho={16} />
                    {p.entrega === 'RETIRADA' ? 'Retirar na loja' : 'Entrega da loja'}
                  </span>
                  <span className={`conta-situacao conta-situacao--${p.situacaoPagamento.toLowerCase()}`}>
                    {SITUACAO_CONTA[p.situacaoPagamento]}
                  </span>
                </div>
                <p className="vendas__quem">
                  {p.cliente ?? 'Venda sem cliente'}
                  {p.pet ? ` · para ${p.pet}` : ''}
                  {p.enderecoEntrega ? ` · ${p.enderecoEntrega}` : ''}
                </p>
                <ul className="vendas__itens">
                  {p.itens.map((i) => (
                    <li key={i.produtoId}>
                      {i.quantidade} × {i.nome} <span>{reais(i.valorUnitario * i.quantidade)}</span>
                    </li>
                  ))}
                </ul>
                {p.observacao && <p className="vendas__obs">“{p.observacao}”</p>}
                <div className="vendas__rodape">
                  <strong>Total {reais(p.total)}</strong>
                  {p.saldo > 0 && p.situacaoPagamento !== 'A_PAGAR' && <span>falta {reais(p.saldo)}</span>}
                  <span className="admin__acoes">
                    {podeRegistrar && p.saldo > 0 && p.status !== 'CANCELADO' && (
                      <Botao variante="texto" className="botao--compacto" icone="cash-multiple" onClick={() => setRecebendo(p)}>
                        Recebi no local
                      </Botao>
                    )}
                    {p.status === 'RESERVADO' && (
                      <Botao className="botao--compacto" variante="secundaria" carregando={enviando === p.id} onClick={() => void mudar(p, 'SEPARADO')}>
                        Separado
                      </Botao>
                    )}
                    {(p.status === 'RESERVADO' || p.status === 'SEPARADO') && (
                      <>
                        <Botao className="botao--compacto" icone="check" carregando={enviando === p.id} onClick={() => void mudar(p, 'ENTREGUE')}>
                          {p.entrega === 'RETIRADA' ? 'Retirado' : 'Entregue'}
                        </Botao>
                        <Botao className="botao--compacto" variante="perigo-suave" icone="close" onClick={() => setCancelando(p)}>
                          Cancelar pedido
                        </Botao>
                      </>
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Paginacao pagina={paginas.pagina} total={paginas.total} quantidade={paginas.quantidade} aoMudar={paginas.setPagina} rotulo="Páginas de pedidos" />

      <Dialogo
        aberto={!!cancelando}
        titulo={`Cancelar o pedido ${cancelando?.codigo ?? ''}?`}
        aoFechar={() => setCancelando(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setCancelando(null)}>
              Voltar
            </Botao>
            <Botao variante="perigo" carregando={!!enviando} onClick={() => cancelando && void mudar(cancelando, 'CANCELADO', motivo)}>
              Cancelar pedido
            </Botao>
          </>
        }
      >
        <p>O estoque dos produtos volta e o tutor recebe o aviso no app. Se já foi pago, faça o estorno no meio de pagamento.</p>
        <label className="admin__selecao">
          Motivo (opcional, vai no aviso ao tutor)
          <textarea rows={2} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </label>
      </Dialogo>

      <RecebimentoNoLocal
        alvo={recebendo ? { pedidoId: recebendo.id } : null}
        descricao={recebendo ? `Pedido ${recebendo.codigo}` : ''}
        saldo={recebendo?.saldo ?? 0}
        aoFechar={() => setRecebendo(null)}
        aoRegistrar={(texto) => {
          setRecebendo(null);
          setAviso({ tipo: 'sucesso', titulo: texto });
          setVersao((v) => v + 1);
        }}
      />

      {balcao && (
        <VendaBalcao
          empresaId={empresaId}
          aoFechar={() => setBalcao(false)}
          aoVender={(p) => {
            setBalcao(false);
            setAba('ENTREGUE');
            setAviso({ tipo: 'sucesso', titulo: `Venda ${p.codigo} registrada (${reais(p.total)}). Registre o pagamento em "Recebi no local".` });
            setVersao((v) => v + 1);
            if (podeRegistrar) setRecebendo(p);
          }}
        />
      )}
    </div>
  );
}

/**
 * Venda no balcão: escolhe os produtos (com busca), a quantidade e, se quiser, o cliente. Quem
 * ainda não é cliente pode ser cadastrado ali mesmo, com nome e e-mail (o termo de consentimento
 * vai por e-mail, como em Clientes); a venda sem cliente continua valendo para quem só passa.
 */
function VendaBalcao({ empresaId, aoFechar, aoVender }: { empresaId: string; aoFechar: () => void; aoVender: (p: Pedido) => void }) {
  const [produtos, setProdutos] = useState<Produto[] | null>(null);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [quantidades, setQuantidades] = useState<Record<string, number>>({});
  const [clienteId, setClienteId] = useState('');
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [novo, setNovo] = useState<{ nome: string; email: string; telefone: string } | null>(null);
  const [cadastrando, setCadastrando] = useState(false);
  const [avisoCliente, setAvisoCliente] = useState<string | null>(null);

  async function cadastrarCliente() {
    if (!novo) return;
    if (novo.nome.trim().length < 2 || !novo.email.includes('@')) {
      setErro('Para cadastrar na hora, informe o nome e o e-mail do cliente.');
      return;
    }
    setCadastrando(true);
    setErro(null);
    const { data, error } = await api.POST('/empresas/{empresaId}/clientes', {
      params: { path: { empresaId } },
      body: {
        nome: novo.nome.trim(),
        email: novo.email.trim(),
        meioConsentimento: 'LINK_DIGITAL',
        ...(novo.telefone.trim() ? { telefone: novo.telefone.trim() } : {}),
      },
    });
    setCadastrando(false);
    if (error || !data?.id) {
      setErro(mensagemDoErro(error));
      return;
    }
    setClientes((lista) => [...lista, data].sort((a, b) => (a.nome ?? '').localeCompare(b.nome ?? '', 'pt-BR')));
    setClienteId(data.id);
    setNovo(null);
    setAvisoCliente(`${data.nome ?? novo.nome} cadastrado. O termo de consentimento foi para o e-mail.`);
  }

  useEffect(() => {
    let ativo = true;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/produtos', caminho),
      api.GET('/empresas/{empresaId}/clientes', caminho).catch(() => ({ data: undefined })),
    ]).then(([p, c]) => {
      if (!ativo) return;
      setProdutos((p.data ?? []).filter((x) => x.ativo));
      setClientes((c.data ?? []).sort((a, b) => (a.nome ?? '').localeCompare(b.nome ?? '', 'pt-BR')));
    });
    return () => {
      ativo = false;
    };
  }, [empresaId]);

  const termo = busca.trim().toLowerCase();
  const visiveis = (produtos ?? []).filter((p) => !termo || p.nome.toLowerCase().includes(termo));
  const escolhidos = (produtos ?? []).filter((p) => (quantidades[p.id] ?? 0) > 0);
  const total = escolhidos.reduce((t, p) => t + p.preco * (quantidades[p.id] ?? 0), 0);

  function mudarQuantidade(p: Produto, q: number) {
    const max = p.estoque ?? 999;
    setQuantidades({ ...quantidades, [p.id]: Math.max(0, Math.min(max, q)) });
  }

  async function vender() {
    if (escolhidos.length === 0) {
      setErro('Escolha ao menos um produto.');
      return;
    }
    setEnviando(true);
    setErro(null);
    const { data, error } = await api.POST('/pedidos/balcao', {
      body: {
        itens: escolhidos.map((p) => ({ produtoId: p.id, quantidade: quantidades[p.id] })),
        ...(clienteId ? { clienteId } : {}),
      },
    });
    setEnviando(false);
    if (error || !data) {
      setErro(mensagemDoErro(error));
      return;
    }
    aoVender(data);
  }

  return (
    <Dialogo
      aberto
      titulo="Venda no balcão"
      aoFechar={aoFechar}
      acoes={
        <>
          <Botao variante="texto" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao carregando={enviando} onClick={() => void vender()}>
            Registrar venda de {reais(total)}
          </Botao>
        </>
      }
    >
      {erro && <Alerta tipo="erro" titulo="Venda não registrada" mensagem={erro} />}
      {avisoCliente && <Alerta tipo="sucesso" titulo={avisoCliente} />}
      {novo ? (
        <fieldset className="vendas__novo-cliente">
          <legend>Cadastrar cliente agora</legend>
          <Campo rotulo="Nome" autoComplete="off" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
          <Campo
            rotulo="E-mail"
            type="email"
            autoComplete="off"
            ajuda="O termo de consentimento vai para este e-mail."
            value={novo.email}
            onChange={(e) => setNovo({ ...novo, email: e.target.value })}
          />
          <Campo
            rotulo="Celular (opcional)"
            inputMode="tel"
            autoComplete="off"
            value={novo.telefone}
            onChange={(e) => setNovo({ ...novo, telefone: e.target.value })}
          />
          <div className="admin__acoes">
            <Botao variante="secundaria" carregando={cadastrando} onClick={() => void cadastrarCliente()}>
              Cadastrar e usar nesta venda
            </Botao>
            <Botao variante="texto" onClick={() => setNovo(null)}>
              Voltar para a lista
            </Botao>
          </div>
        </fieldset>
      ) : (
        <div className="vendas__cliente">
          <label className="admin__selecao">
            Cliente (opcional)
            <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">Sem cliente (só de passagem)</option>
              {clientes
                .filter((c) => c.ativo !== false)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
            </select>
          </label>
          <Botao variante="texto" icone="account-plus-outline" onClick={() => setNovo({ nome: '', email: '', telefone: '' })}>
            Cadastrar cliente agora
          </Botao>
        </div>
      )}
      <Campo rotulo="Buscar produto" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {produtos === null ? (
        <p role="status">Carregando…</p>
      ) : produtos.length === 0 ? (
        <Alerta tipo="info" titulo="Nenhum produto ativo" mensagem="Cadastre os produtos no Catálogo, na aba Produtos." />
      ) : (
        <ul className="vendas__balcao">
          {visiveis.map((p) => (
            <li key={p.id}>
              <span>
                <strong>{p.nome}</strong>
                <small>
                  {reais(p.preco)}
                  {p.estoque !== undefined && p.estoque !== null ? ` · ${p.estoque} em estoque` : ''}
                </small>
              </span>
              <span className="vendas__quantidade">
                <button type="button" aria-label={`Menos ${p.nome}`} onClick={() => mudarQuantidade(p, (quantidades[p.id] ?? 0) - 1)}>
                  −
                </button>
                <output aria-label={`Quantidade de ${p.nome}`}>{quantidades[p.id] ?? 0}</output>
                <button
                  type="button"
                  aria-label={`Mais ${p.nome}`}
                  disabled={!p.disponivel}
                  onClick={() => mudarQuantidade(p, (quantidades[p.id] ?? 0) + 1)}
                >
                  +
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Dialogo>
  );
}
