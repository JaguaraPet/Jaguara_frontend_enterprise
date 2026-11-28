import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Dialogo, Icone } from '../../componentes';
import { mensagemDoErro } from './erros';
import { EVENTOS_WEBHOOK } from './itensIntegracao';
import type { EventoWebhook } from './itensIntegracao';
import './admin.css';

type Webhook = components['schemas']['Webhook'];

/**
 * Cadastrar, alterar e excluir um webhook de saída (UC-30, RN36) numa tela própria: só HTTPS,
 * assinado com HMAC-SHA256. O segredo aparece uma vez, na volta para a lista.
 */
export function EditarWebhook() {
  const { webhookId } = useParams();
  const novo = !webhookId;
  const navegar = useNavigate();
  const [atual, setAtual] = useState<Webhook | null>(null);
  const [naoAchou, setNaoAchou] = useState(false);
  const [url, setUrl] = useState('');
  const [eventos, setEventos] = useState<EventoWebhook[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    if (novo) return;
    let ativo = true;
    void api.GET('/admin/webhooks').then(({ data }) => {
      if (!ativo) return;
      const w = (data ?? []).find((x) => x.id === webhookId);
      if (!w) {
        setNaoAchou(true);
        return;
      }
      setAtual(w);
      setUrl(w.url ?? '');
      setEventos((w.eventos ?? []) as EventoWebhook[]);
    });
    return () => {
      ativo = false;
    };
  }, [novo, webhookId]);

  function marcar(evento: EventoWebhook, marcado: boolean) {
    setEventos((atuais) => (marcado ? [...atuais, evento] : atuais.filter((e) => e !== evento)));
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (eventos.length === 0) {
      setErro('Escolha pelo menos um evento.');
      return;
    }
    setSalvando(true);
    if (novo) {
      const { data, error } = await api.POST('/admin/webhooks', { body: { url, eventos, metodoAutenticacao: 'HMAC_SHA256' } });
      setSalvando(false);
      if (error) {
        setErro(mensagemDoErro(error));
        return;
      }
      void navegar('/admin/webhooks', { state: { segredo: data?.segredo ?? null } });
      return;
    }
    const { error } = await api.PATCH('/admin/webhooks/{webhookId}', {
      params: { path: { webhookId: webhookId! } },
      body: { url, eventos },
    });
    setSalvando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    void navegar('/admin/webhooks', { state: { aviso: 'Webhook alterado' } });
  }

  async function excluir() {
    setSalvando(true);
    const { error } = await api.DELETE('/admin/webhooks/{webhookId}', { params: { path: { webhookId: webhookId! } } });
    setSalvando(false);
    setConfirmando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    void navegar('/admin/webhooks', { state: { aviso: 'Webhook excluído' } });
  }

  const voltar = (
    <p>
      <Link className="botao-link botao-link--discreto" to="/admin/webhooks">
        <Icone nome="arrow-left" tamanho={18} />
        Voltar para os webhooks
      </Link>
    </p>
  );

  if (naoAchou) {
    return (
      <div className="pagina pagina--formulario">
        {voltar}
        <Alerta tipo="erro" titulo="Webhook não encontrado" mensagem="Ele pode ter sido excluído." />
      </div>
    );
  }

  return (
    <div className="pagina pagina--formulario">
      {voltar}
      <h1>{novo ? 'Novo webhook' : 'Alterar webhook'}</h1>
      {erro && <Alerta tipo="erro" titulo={novo ? 'Webhook não salvo' : 'Não foi possível concluir'} mensagem={erro} />}
      {!novo && !atual ? (
        <p role="status">Carregando…</p>
      ) : (
        <Cartao titulo="Dados do webhook" subtitulo="O parceiro recebe cada evento por POST, assinado com HMAC-SHA256.">
          <form className="admin__formulario" onSubmit={(e) => void salvar(e)} aria-label="Webhook">
            <Campo rotulo="URL HTTPS do parceiro" type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} required />
            <fieldset className="admin__eventos">
              <legend>Eventos</legend>
              {EVENTOS_WEBHOOK.map((ev) => (
                <label key={ev.valor}>
                  <input type="checkbox" checked={eventos.includes(ev.valor)} onChange={(e) => marcar(ev.valor, e.target.checked)} />
                  {ev.rotulo}
                </label>
              ))}
            </fieldset>
            <div className="admin__acoes">
              <Botao type="submit" carregando={salvando}>
                {novo ? 'Salvar webhook' : 'Salvar alteração'}
              </Botao>
              <Link className="botao-link botao-link--discreto" to="/admin/webhooks">
                Cancelar
              </Link>
            </div>
          </form>
        </Cartao>
      )}

      {!novo && atual && (
        <Cartao titulo="Excluir webhook" subtitulo="O parceiro deixa de receber os avisos na hora.">
          <Botao variante="perigo" onClick={() => setConfirmando(true)}>
            Excluir webhook
          </Botao>
        </Cartao>
      )}

      <Dialogo
        aberto={confirmando}
        titulo="Excluir este webhook?"
        aoFechar={() => setConfirmando(false)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" carregando={salvando} onClick={() => void excluir()}>
              Excluir
            </Botao>
          </>
        }
      >
        <p>{atual?.url} deixa de receber os eventos. Para pausar sem perder a configuração, use Desativar na lista.</p>
      </Dialogo>
    </div>
  );
}
