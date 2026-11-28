import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { api } from '../../api/cliente';
import { Alerta, Botao, BotaoLink, Icone } from '../../componentes';
import { Abas } from '../../componentes/Abas';
import { useUsuario } from '../../sessao/useUsuario';
import { CATEGORIAS, CATEGORIAS_PRODUTO, reais, rotuloCategoria, rotuloCategoriaProduto, rotuloTipo, TIPOS_RECURSO } from './itensCatalogo';
import type { Produto, Recurso, Servico } from './itensCatalogo';
import '../admin/admin.css';
import '../admin/logs.css';
import './catalogo.css';
import { FiltrosCatalogo, NadaComFiltro } from './FiltrosCatalogo';
import { contem, naSituacao, SEM_FILTRO } from './filtroCatalogo';
import type { FiltroCatalogo } from './filtroCatalogo';
import { PlanosMensais } from './PlanosMensais';
import { EstoqueDoProduto } from './EstoqueDoProduto';

const PARTES = [
  { chave: 'servicos', rotulo: 'Serviços' },
  { chave: 'recursos', rotulo: 'Salas e equipamentos' },
  { chave: 'produtos', rotulo: 'Produtos' },
  { chave: 'planos', rotulo: 'Planos mensais' },
] as const;
type Parte = (typeof PARTES)[number]['chave'];

/**
 * Catálogo de serviços e recursos da empresa (UC-38). Todas as abas seguem o mesmo jeito: busca e
 * filtros no alto e a lista em linhas. Cadastrar, alterar e excluir abrem uma tela própria
 * (padrão de telas); os planos mensais, uma janela.
 */
export function Catalogo() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const editaServico = usuario?.permissoes.includes('servico:editar') ?? false;
  const editaRecurso = usuario?.permissoes.includes('recurso:editar') ?? false;
  const editaProduto = usuario?.permissoes.includes('produto:editar') ?? false;
  // Planos mexem com preço: só quem o Proprietário deixou configurar recebimentos, preços e planos.
  const editaPlano = usuario?.permissoes.includes('financeiro:configurar') ?? false;
  const [parametros, setParametros] = useSearchParams();
  const parte: Parte = (PARTES.find((p) => p.chave === parametros.get('aba'))?.chave ?? 'servicos') as Parte;
  // Volta das telas de cadastro com a mensagem do que foi salvo ou excluído.
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso;
  const [servicos, setServicos] = useState<Servico[] | null>(null);
  const [recursos, setRecursos] = useState<Recurso[] | null>(null);
  const [produtos, setProdutos] = useState<Produto[] | null>(null);
  const [filtros, setFiltros] = useState<Record<Parte, FiltroCatalogo>>({
    servicos: SEM_FILTRO,
    recursos: SEM_FILTRO,
    produtos: SEM_FILTRO,
    planos: SEM_FILTRO,
  });
  const filtro = filtros[parte];
  const mudarFiltro = (f: FiltroCatalogo) => setFiltros((atual) => ({ ...atual, [parte]: f }));
  const limpar = () => mudarFiltro(SEM_FILTRO);
  const termo = filtro.busca.trim().toLowerCase();
  // O botão "Novo plano mensal" fica no topo, como nas outras abas; o formulário é do PlanosMensais.
  const [pedidoNovoPlano, setPedidoNovoPlano] = useState(0);
  /** Produto com a janela de estoque aberta. */
  const [estoqueDe, setEstoqueDe] = useState<Produto | null>(null);
  const [versaoProdutos, setVersaoProdutos] = useState(0);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/servicos', caminho),
      api.GET('/empresas/{empresaId}/recursos', caminho),
      api.GET('/empresas/{empresaId}/produtos', caminho).catch(() => ({ data: [] as Produto[] })),
    ]).then(([s, r, p]) => {
      if (!ativo) return;
      setServicos(s.data ?? []);
      // Turmas e baias ficam em Hospedagem e creche.
      setRecursos((r.data ?? []).filter((x) => x.tipo !== 'TURMA' && x.tipo !== 'BAIA'));
      setProdutos(p.data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, versaoProdutos]);

  const servicosFiltrados = (servicos ?? []).filter(
    (s) =>
      (contem(s.nome, termo) || contem(s.descricao, termo)) &&
      (!filtros.servicos.grupo || s.categoria === filtros.servicos.grupo) &&
      naSituacao(s.ativo, filtros.servicos.situacao),
  );
  const recursosFiltrados = (recursos ?? []).filter(
    (r) =>
      contem(r.nome, termo) &&
      (!filtros.recursos.grupo || r.tipo === filtros.recursos.grupo) &&
      naSituacao(r.ativo, filtros.recursos.situacao),
  );
  const produtosFiltrados = (produtos ?? []).filter(
    (p) =>
      (contem(p.nome, termo) || contem(p.descricao, termo)) &&
      (!filtros.produtos.grupo || p.categoria === filtros.produtos.grupo) &&
      (filtros.produtos.situacao === 'esgotados'
        ? p.ativo && !p.disponivel
        : filtros.produtos.situacao === 'baixo'
          ? p.estoque !== undefined && (p.estoque === 0 || !!p.estoqueBaixo)
          : naSituacao(p.ativo, filtros.produtos.situacao)),
  );
  const paginaServicos = usePaginacao(servicosFiltrados, 20);
  const paginaRecursos = usePaginacao(recursosFiltrados, 20);
  const paginaProdutos = usePaginacao(produtosFiltrados, 20);

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <div>
          <h1>Catálogo</h1>
          <p className="pagina__descricao">
            Serviços, produtos e planos mensais com preço, e as salas e equipamentos. Diárias, turmas e baias ficam em{' '}
            <Link to="/estadias">Hospedagem e creche</Link>.
          </p>
        </div>
        {parte === 'servicos' && editaServico && (
          <Link className="botao-link botao-link--primaria" to="/catalogo/servicos/novo">
            + Novo serviço
          </Link>
        )}
        {parte === 'recursos' && editaRecurso && (
          <Link className="botao-link botao-link--primaria" to="/catalogo/recursos/novo">
            + Nova sala ou equipamento
          </Link>
        )}
        {parte === 'produtos' && editaProduto && (
          <Link className="botao-link botao-link--primaria" to="/catalogo/produtos/novo">
            + Novo produto
          </Link>
        )}
        {parte === 'planos' && editaPlano && (
          <Botao icone="plus" onClick={() => setPedidoNovoPlano((n) => n + 1)}>
            Novo plano mensal
          </Botao>
        )}
      </div>
      <Abas
        abas={PARTES}
        ativa={parte}
        aoMudar={(p) => setParametros(p === 'servicos' ? {} : { aba: p }, { replace: true })}
        rotulo="Partes do catálogo"
        id="catalogo"
      />
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}

      {parte === 'servicos' && servicos !== null && servicos.length > 0 && (
        <FiltrosCatalogo
          filtro={filtro}
          aoMudar={mudarFiltro}
          rotuloBusca="Buscar serviço"
          rotuloGrupo="Categoria"
          grupos={CATEGORIAS}
        />
      )}
      {parte === 'servicos' && (
        <div className="preenche preenche--rola catalogo__painel" id="catalogo-painel" role="tabpanel" aria-labelledby="catalogo-aba-servicos">
          {servicos === null ? (
            <p role="status">Carregando…</p>
          ) : servicos.length === 0 ? (
            <Alerta tipo="info" titulo="Nenhum serviço no catálogo" mensagem="Cadastre o primeiro em + Novo serviço." />
          ) : servicosFiltrados.length === 0 ? (
            <NadaComFiltro aoLimpar={limpar} />
          ) : (
            <div className="logs__tabela" role="region" aria-label="Serviços" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Serviço</th>
                    <th scope="col">Categoria</th>
                    <th scope="col">Preço</th>
                    <th scope="col">Duração</th>
                    <th scope="col">Situação</th>
                    {editaServico && <th scope="col">Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {paginaServicos.itens.map((s) => (
                    <tr key={s.id} className={s.ativo ? undefined : 'catalogo__linha--inativa'}>
                      <td>{s.nome}</td>
                      <td>{rotuloCategoria(s.categoria)}</td>
                      <td>
                        {reais(s.preco)}
                        {s.cobranca === 'POR_DIARIA' ? ' / diária' : ''}
                      </td>
                      <td>{s.cobranca === 'POR_DIARIA' && s.categoria === 'HOSPEDAGEM' ? 'Por noite' : `${s.duracaoMinutos} min`}</td>
                      <td>{s.ativo ? 'Ativo' : 'Inativo'}</td>
                      {editaServico && (
                        <td>
                          <BotaoLink to={`/catalogo/servicos/${s.id}`} aria-label={`Alterar ${s.nome}`}>
                            Alterar
                          </BotaoLink>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {parte === 'servicos' && (
        <Paginacao
          pagina={paginaServicos.pagina}
          total={paginaServicos.total}
          quantidade={paginaServicos.quantidade}
          aoMudar={paginaServicos.setPagina}
          rotulo="Páginas de serviços"
        />
      )}

      {parte === 'recursos' && recursos !== null && recursos.length > 0 && (
        <FiltrosCatalogo
          filtro={filtro}
          aoMudar={mudarFiltro}
          rotuloBusca="Buscar sala ou equipamento"
          rotuloGrupo="Tipo"
          grupos={TIPOS_RECURSO.filter((t) => t.valor !== 'TURMA' && t.valor !== 'BAIA')}
        />
      )}
      {parte === 'recursos' && (
        <div className="preenche preenche--rola catalogo__painel" id="catalogo-painel" role="tabpanel" aria-labelledby="catalogo-aba-recursos">
          {recursos === null ? (
            <p role="status">Carregando…</p>
          ) : recursos.length === 0 ? (
            <Alerta
              tipo="info"
              titulo="Nenhuma sala ou equipamento cadastrado"
              mensagem="Salas, equipamentos e baias evitam dois atendimentos no mesmo lugar ao mesmo tempo."
            />
          ) : recursosFiltrados.length === 0 ? (
            <NadaComFiltro aoLimpar={limpar} />
          ) : (
            <div className="logs__tabela" role="region" aria-label="Salas e equipamentos" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Nome</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Vagas</th>
                    <th scope="col">Situação</th>
                    {editaRecurso && <th scope="col">Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {paginaRecursos.itens.map((r) => (
                    <tr key={r.id} className={r.ativo ? undefined : 'catalogo__linha--inativa'}>
                      <td>{r.nome}</td>
                      <td>{rotuloTipo(r.tipo)}</td>
                      <td>{r.capacidade ?? 1}</td>
                      <td>{r.ativo ? 'Ativo' : 'Inativo'}</td>
                      {editaRecurso && (
                        <td>
                          <BotaoLink to={`/catalogo/recursos/${r.id}`} aria-label={`Alterar ${r.nome}`}>
                            Alterar
                          </BotaoLink>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {parte === 'recursos' && (
        <Paginacao
          pagina={paginaRecursos.pagina}
          total={paginaRecursos.total}
          quantidade={paginaRecursos.quantidade}
          aoMudar={paginaRecursos.setPagina}
          rotulo="Páginas de salas e equipamentos"
        />
      )}

      {parte === 'produtos' && produtos !== null && produtos.length > 0 && (
        <FiltrosCatalogo
          filtro={filtro}
          aoMudar={mudarFiltro}
          rotuloBusca="Buscar produto"
          rotuloGrupo="Categoria"
          grupos={CATEGORIAS_PRODUTO}
          esgotados
        />
      )}
      {parte === 'produtos' && (
        <div className="preenche preenche--rola catalogo__painel" id="catalogo-painel" role="tabpanel" aria-labelledby="catalogo-aba-produtos">
          {produtos === null ? (
            <p role="status">Carregando…</p>
          ) : produtos.length === 0 ? (
            <Alerta
              tipo="info"
              titulo="Nenhum produto cadastrado"
              mensagem="Ração, petiscos, acessórios ou medicamentos: os tutores clientes veem no app e reservam para retirar (ou a loja entrega, se você ativar no Perfil da empresa)."
            />
          ) : produtosFiltrados.length === 0 ? (
            <NadaComFiltro aoLimpar={limpar} />
          ) : (
            <div className="logs__tabela" role="region" aria-label="Produtos" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Produto</th>
                    <th scope="col">Categoria</th>
                    <th scope="col">Preço</th>
                    <th scope="col">Estoque</th>
                    <th scope="col">Situação</th>
                    {editaProduto && <th scope="col">Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {paginaProdutos.itens.map((p) => (
                    <tr key={p.id} className={p.ativo ? undefined : 'catalogo__linha--inativa'}>
                      <td>
                        {/* A foto pequena ajuda a achar o produto na lista. */}
                        <span className="catalogo__com-foto">
                          {p.fotoUrl ? (
                            <img src={p.fotoUrl} alt="" className="catalogo__miniatura" loading="lazy" />
                          ) : (
                            <span className="catalogo__miniatura catalogo__produto-foto--vazia" aria-hidden="true">
                              <Icone nome="package-variant-closed" tamanho={18} />
                            </span>
                          )}
                          {p.nome}
                        </span>
                      </td>
                      <td>{rotuloCategoriaProduto(p.categoria)}</td>
                      <td>{reais(p.preco)}</td>
                      <td>
                        {p.estoque === undefined || p.estoque === null ? (
                          <span className="catalogo__sem-estoque">Sem controle</span>
                        ) : (
                          <button
                            type="button"
                            className="catalogo__estoque"
                            data-situacao={p.estoque === 0 ? 'zero' : p.estoqueBaixo ? 'baixo' : 'ok'}
                            onClick={() => setEstoqueDe(p)}
                            aria-label={`Estoque de ${p.nome}: ${p.estoque === 0 ? 'esgotado' : `${p.estoque} em estoque`}${p.estoqueBaixo && p.estoque > 0 ? ', baixo' : ''}. Abrir entradas, saídas e histórico`}
                          >
                            {p.estoque === 0 ? 'Esgotado' : `${p.estoque} em estoque`}
                            {p.estoqueBaixo && p.estoque > 0 && <span className="catalogo__baixo">baixo</span>}
                          </button>
                        )}
                      </td>
                      <td>{p.ativo ? 'Ativo' : 'Inativo'}</td>
                      {editaProduto && (
                        <td>
                          <BotaoLink to={`/catalogo/produtos/${p.id}`} aria-label={`Alterar ${p.nome}`}>
                            Alterar
                          </BotaoLink>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {estoqueDe && editaProduto && (
        <EstoqueDoProduto
          produtoId={estoqueDe.id!}
          nome={estoqueDe.nome}
          aberto
          aoFechar={() => setEstoqueDe(null)}
          aoMudar={() => setVersaoProdutos((v) => v + 1)}
        />
      )}
      {parte === 'produtos' && (
        <Paginacao
          pagina={paginaProdutos.pagina}
          total={paginaProdutos.total}
          quantidade={paginaProdutos.quantidade}
          aoMudar={paginaProdutos.setPagina}
          rotulo="Páginas de produtos"
        />
      )}

      {parte === 'planos' && (
        <PlanosMensais
          empresaId={empresaId}
          servicos={servicos ?? []}
          podeEditar={editaPlano}
          pedidoNovo={pedidoNovoPlano}
          filtro={filtro}
          aoMudarFiltro={mudarFiltro}
        />
      )}
    </div>
  );
}
