import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { api } from '../../api/cliente';
import { Alerta } from '../../componentes';
import { Abas } from '../../componentes/Abas';
import { useUsuario } from '../../sessao/useUsuario';
import { reais, rotuloCategoria, rotuloTipo } from './itensCatalogo';
import type { Recurso, Servico } from './itensCatalogo';
import '../admin/admin.css';
import '../admin/logs.css';
import './catalogo.css';

const PARTES = [
  { chave: 'servicos', rotulo: 'Serviços' },
  { chave: 'recursos', rotulo: 'Salas e equipamentos' },
] as const;
type Parte = (typeof PARTES)[number]['chave'];

/**
 * Catálogo de serviços e recursos da empresa (UC-38). A lista mostra o que existe; cadastrar,
 * alterar e excluir abrem uma tela própria (padrão de telas).
 */
export function Catalogo() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const editaServico = usuario?.permissoes.includes('servico:editar') ?? false;
  const editaRecurso = usuario?.permissoes.includes('recurso:editar') ?? false;
  const [parametros, setParametros] = useSearchParams();
  const parte: Parte = parametros.get('aba') === 'recursos' ? 'recursos' : 'servicos';
  // Volta das telas de cadastro com a mensagem do que foi salvo ou excluído.
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso;
  const [servicos, setServicos] = useState<Servico[] | null>(null);
  const [recursos, setRecursos] = useState<Recurso[] | null>(null);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/servicos', caminho),
      api.GET('/empresas/{empresaId}/recursos', caminho),
    ]).then(([s, r]) => {
      if (!ativo) return;
      setServicos(s.data ?? []);
      setRecursos(r.data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId]);

  const paginaServicos = usePaginacao(servicos ?? [], 20);
  const paginaRecursos = usePaginacao(recursos ?? [], 20);

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <div>
          <h1>Serviços</h1>
          <p className="pagina__descricao">O que a empresa oferece, com preço e duração, e as salas e equipamentos.</p>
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
      </div>
      <Abas
        abas={PARTES}
        ativa={parte}
        aoMudar={(p) => setParametros(p === 'recursos' ? { aba: 'recursos' } : {}, { replace: true })}
        rotulo="Partes do catálogo"
        id="catalogo"
      />
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}

      {parte === 'servicos' && (
        <div className="preenche preenche--rola catalogo__painel" id="catalogo-painel" role="tabpanel" aria-labelledby="catalogo-aba-servicos">
          {servicos === null ? (
            <p role="status">Carregando…</p>
          ) : servicos.length === 0 ? (
            <Alerta tipo="info" titulo="Nenhum serviço no catálogo" mensagem="Cadastre o primeiro em + Novo serviço." />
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
                    <tr key={s.id}>
                      <td>{s.nome}</td>
                      <td>{rotuloCategoria(s.categoria)}</td>
                      <td>{reais(s.preco)}</td>
                      <td>{s.duracaoMinutos} min</td>
                      <td>{s.ativo ? 'Ativo' : 'Inativo'}</td>
                      {editaServico && (
                        <td>
                          <Link className="botao-link" to={`/catalogo/servicos/${s.id}`} aria-label={`Alterar ${s.nome}`}>
                            Alterar
                          </Link>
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
          ) : (
            <div className="logs__tabela" role="region" aria-label="Salas e equipamentos" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Nome</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Situação</th>
                    {editaRecurso && <th scope="col">Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {paginaRecursos.itens.map((r) => (
                    <tr key={r.id}>
                      <td>{r.nome}</td>
                      <td>{rotuloTipo(r.tipo)}</td>
                      <td>{r.ativo ? 'Ativo' : 'Inativo'}</td>
                      {editaRecurso && (
                        <td>
                          <Link className="botao-link" to={`/catalogo/recursos/${r.id}`} aria-label={`Alterar ${r.nome}`}>
                            Alterar e horários
                          </Link>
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
    </div>
  );
}
