import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Icone } from '../../componentes';
import { EVENTOS_WEBHOOK } from './itensIntegracao';
import './logs.css';
import './admin.css';

type Webhook = components['schemas']['Webhook'];
/**
 * Webhooks de saída (UC-30, RN36): a lista com ativar e desativar; cadastrar, alterar e excluir
 * abrem uma tela própria. O segredo de assinatura aparece uma vez, logo depois de cadastrar.
 */
export function Webhooks() {
  const volta = useLocation().state as { segredo?: string | null; aviso?: string } | null;
  const [lista, setLista] = useState<Webhook[] | null>(null);
  const [erroLista, setErroLista] = useState(false);

  // Cada mudança incrementa a versão e a lista é buscada de novo.
  const [versao, setVersao] = useState(0);
  const carregar = useCallback(() => setVersao((v) => v + 1), []);

  useEffect(() => {
    let ativo = true;
    void api.GET('/admin/webhooks').then(({ data, error }) => {
      if (!ativo) return;
      setErroLista(!!error);
      setLista(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function alternar(webhook: Webhook) {
    await api.PATCH('/admin/webhooks/{webhookId}', {
      params: { path: { webhookId: webhook.id! } },
      body: { ativo: !webhook.ativo },
    });
    carregar();
  }

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <h1>Webhooks</h1>
        <Link className="botao-link botao-link--primaria" to="/admin/webhooks/novo">
          <Icone nome="plus" tamanho={18} />
          Novo webhook
        </Link>
      </div>
      {volta?.segredo && (
        <Alerta
          tipo="sucesso"
          titulo="Webhook salvo. Guarde o segredo agora"
          mensagem={`Segredo de assinatura: ${volta.segredo}. Ele não aparece de novo; o parceiro confere o cabeçalho X-Jaguara-Assinatura com ele.`}
        />
      )}
      {volta?.aviso && <Alerta tipo="sucesso" titulo={volta.aviso} />}

      {erroLista && <Alerta tipo="erro" titulo="Não foi possível carregar os webhooks" />}
      {lista === null ? (
        <p role="status">Carregando…</p>
      ) : lista.length === 0 ? (
        <Alerta tipo="info" titulo="Nenhum webhook cadastrado" />
      ) : (
        <div className="logs__tabela preenche preenche--rola" role="region" aria-label="Webhooks cadastrados" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">URL</th>
                <th scope="col">Eventos</th>
                <th scope="col">Situação</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((w) => (
                <tr key={w.id}>
                  <td>
                    <code>{w.url}</code>
                  </td>
                  <td>
                    {(w.eventos ?? [])
                      .map((e) => EVENTOS_WEBHOOK.find((ev) => ev.valor === e)?.rotulo ?? e)
                      .join(', ')}
                  </td>
                  <td>{w.ativo ? 'Ativo' : 'Desativado'}</td>
                  <td className="admin__acoes">
                    <Link className="botao botao--texto" to={`/admin/webhooks/${w.id}`} aria-label={`Alterar o webhook ${w.url}`}>
                      Alterar
                    </Link>
                    <Botao variante="texto" onClick={() => void alternar(w)}>
                      {w.ativo ? 'Desativar' : 'Ativar'}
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
