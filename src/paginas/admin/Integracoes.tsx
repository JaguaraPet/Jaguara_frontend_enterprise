import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Icone } from '../../componentes';
import { TIPOS_INTEGRACAO } from './itensIntegracao';
import './logs.css';
import './admin.css';

type Integracao = components['schemas']['Integracao'];
type Tipo = NonNullable<Integracao['tipo']>;
type Aviso = { tipo: 'sucesso' | 'erro' | 'alerta'; titulo: string; mensagem?: string };

const rotuloTipo = (tipo?: Tipo) => TIPOS_INTEGRACAO.find((t) => t.valor === tipo)?.rotulo ?? '-';

/**
 * Integrações com provedores externos (UC-27, RN33): a lista com testar, ativar e desativar;
 * cadastrar, alterar e excluir abrem uma tela própria. Credenciais cifradas, nunca exibidas.
 */
export function Integracoes() {
  const [lista, setLista] = useState<Integracao[] | null>(null);
  const [erroLista, setErroLista] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>((useLocation().state as { aviso?: Aviso } | null)?.aviso ?? null);

  // Cada mudança incrementa a versão e a lista é buscada de novo.
  const [versao, setVersao] = useState(0);
  const carregar = useCallback(() => setVersao((v) => v + 1), []);

  useEffect(() => {
    let ativo = true;
    void api.GET('/admin/integracoes').then(({ data, error }) => {
      if (!ativo) return;
      setErroLista(!!error);
      setLista(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function testar(integracao: Integracao) {
    const { data } = await api.POST('/admin/integracoes/{integracaoId}/teste', {
      params: { path: { integracaoId: integracao.id! } },
    });
    setAviso(
      data?.ok
        ? { tipo: 'sucesso', titulo: `${integracao.nome}: serviço no ar`, mensagem: data.detalhe }
        : { tipo: 'alerta', titulo: `${integracao.nome}: serviço sem resposta`, mensagem: data?.detalhe },
    );
  }

  async function alternar(integracao: Integracao) {
    await api.PATCH('/admin/integracoes/{integracaoId}', {
      params: { path: { integracaoId: integracao.id! } },
      body: { ativa: !integracao.ativa },
    });
    carregar();
  }

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <h1>Integrações</h1>
        <Link className="botao-link botao-link--primaria" to="/admin/integracoes/nova">
          <Icone nome="plus" tamanho={18} />
          Nova integração
        </Link>
      </div>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      {erroLista && <Alerta tipo="erro" titulo="Não foi possível carregar as integrações" />}
      {lista === null ? (
        <p role="status">Carregando…</p>
      ) : lista.length === 0 ? (
        <Alerta tipo="info" titulo="Nenhuma integração cadastrada" />
      ) : (
        <div className="logs__tabela preenche preenche--rola" role="region" aria-label="Integrações cadastradas" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Tipo</th>
                <th scope="col">Endereço</th>
                <th scope="col">Situação</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((i) => (
                <tr key={i.id}>
                  <td>{i.nome}</td>
                  <td>{rotuloTipo(i.tipo)}</td>
                  <td>
                    <code>{i.endpointUrl}</code>
                  </td>
                  <td>{i.ativa ? 'Ativa' : 'Desativada'}</td>
                  <td className="admin__acoes">
                    <Botao variante="secundaria" onClick={() => void testar(i)}>
                      Testar
                    </Botao>
                    <Link className="botao botao--texto" to={`/admin/integracoes/${i.id}`} aria-label={`Alterar ${i.nome}`}>
                      Alterar
                    </Link>
                    <Botao variante="texto" onClick={() => void alternar(i)}>
                      {i.ativa ? 'Desativar' : 'Ativar'}
                    </Botao>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
