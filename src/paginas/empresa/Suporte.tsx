import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Dialogo } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import './suporte.css';

type Chamado = components['schemas']['Chamado'];

const SITUACAO: Record<Chamado['status'], string> = {
  ABERTO: 'Aberto',
  EM_ANALISE: 'Em análise',
  AGUARDANDO_INFORMACAO: 'Esperando sua resposta',
  RESOLVIDO: 'Resolvido',
  FECHADO: 'Fechado',
};

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Ajuda e suporte (UC-26): a empresa abre um chamado para a equipe do Jaguara, acompanha a
 * situação e responde quando o suporte pede mais informação. A resposta também chega por e-mail.
 */
export function Suporte() {
  const [chamados, setChamados] = useState<Chamado[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [abrindo, setAbrindo] = useState(false);
  const [form, setForm] = useState({ titulo: '', descricao: '' });
  const [respondendo, setRespondendo] = useState<Chamado | null>(null);
  const [resposta, setResposta] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    void api.GET('/chamados').then(({ data, error }) => {
      if (!ativo) return;
      if (error) setErro(mensagemDoErro(error));
      setChamados(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function abrir() {
    setEnviando(true);
    setErro(null);
    const { data, error } = await api.POST('/chamados', {
      body: { titulo: form.titulo.trim(), descricao: form.descricao.trim() },
    });
    setEnviando(false);
    if (error || !data) {
      setErro(mensagemDoErro(error));
      return;
    }
    setAbrindo(false);
    setForm({ titulo: '', descricao: '' });
    setAviso(`Chamado ${data.protocolo} aberto. A resposta chega aqui e por e-mail.`);
    setVersao((v) => v + 1);
  }

  async function responder() {
    if (!respondendo) return;
    setEnviando(true);
    setErro(null);
    const { error } = await api.POST('/chamados/{chamadoId}/complemento', {
      params: { path: { chamadoId: respondendo.id } },
      body: { mensagem: resposta.trim() },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    setRespondendo(null);
    setResposta('');
    setAviso('Resposta enviada. O chamado voltou para análise.');
    setVersao((v) => v + 1);
  }

  return (
    <div className="pagina pagina--tela suporte">
      <div className="pagina__cabecalho">
        <div>
          <h1>Ajuda e suporte</h1>
          <p className="pagina__descricao">Fale com a equipe do Jaguara sobre um problema ou uma dúvida do sistema.</p>
        </div>
        <Botao
          icone="plus"
          onClick={() => {
            setErro(null);
            setAbrindo(true);
          }}
        >
          Abrir chamado
        </Botao>
      </div>
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}
      {erro && !abrindo && !respondendo && <Alerta tipo="erro" titulo="Algo deu errado" mensagem={erro} />}
      {chamados === null ? (
        <p role="status">Carregando…</p>
      ) : chamados.length === 0 ? (
        <p className="suporte__vazio">Nenhum chamado ainda. Abra um quando precisar de ajuda.</p>
      ) : (
        <ul className="suporte__lista">
          {chamados.map((c) => (
            <li key={c.id} className={`suporte__chamado suporte__chamado--${c.status.toLowerCase()}`}>
              <div className="suporte__topo">
                <strong>{c.titulo}</strong>
                <span className="suporte__situacao">{SITUACAO[c.status]}</span>
              </div>
              <span className="suporte__meta">
                {c.protocolo} · aberto em {quando(c.dataAbertura)}
                {c.dataFechamento ? ` · encerrado em ${quando(c.dataFechamento)}` : ''}
              </span>
              <p className="suporte__descricao">{c.descricao}</p>
              {c.respostaSuporte && (
                <div className="suporte__resposta">
                  <span>Suporte do Jaguara</span>
                  <p>{c.respostaSuporte}</p>
                </div>
              )}
              {c.status === 'AGUARDANDO_INFORMACAO' && (
                <Botao
                  variante="secundaria"
                  icone="chat-outline"
                  onClick={() => {
                    setErro(null);
                    setResposta('');
                    setRespondendo(c);
                  }}
                >
                  Responder ao suporte
                </Botao>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialogo
        aberto={abrindo}
        titulo="Abrir chamado"
        aoFechar={() => setAbrindo(false)}
        acoes={
          <>
            <Botao
              carregando={enviando}
              disabled={form.titulo.trim().length < 5 || form.descricao.trim().length < 10}
              onClick={() => void abrir()}
            >
              Enviar
            </Botao>
            <Botao variante="texto" onClick={() => setAbrindo(false)}>
              Cancelar
            </Botao>
          </>
        }
      >
        {erro && <Alerta tipo="erro" titulo="Chamado não aberto" mensagem={erro} />}
        <Campo
          rotulo="Assunto"
          maxLength={120}
          value={form.titulo}
          onChange={(e) => setForm({ ...form, titulo: e.target.value })}
          ajuda="Em poucas palavras, por exemplo: não consigo emitir o relatório."
        />
        <label className="admin__selecao">
          O que aconteceu
          <textarea
            rows={5}
            maxLength={4000}
            value={form.descricao}
            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
          />
        </label>
      </Dialogo>

      <Dialogo
        aberto={respondendo !== null}
        titulo="Responder ao suporte"
        aoFechar={() => setRespondendo(null)}
        acoes={
          <>
            <Botao carregando={enviando} disabled={resposta.trim().length < 5} onClick={() => void responder()}>
              Enviar resposta
            </Botao>
            <Botao variante="texto" onClick={() => setRespondendo(null)}>
              Cancelar
            </Botao>
          </>
        }
      >
        {erro && <Alerta tipo="erro" titulo="Resposta não enviada" mensagem={erro} />}
        {respondendo?.respostaSuporte && <p className="suporte__pergunta">{respondendo.respostaSuporte}</p>}
        <label className="admin__selecao">
          Sua resposta
          <textarea rows={4} maxLength={2000} value={resposta} onChange={(e) => setResposta(e.target.value)} />
        </label>
      </Dialogo>
    </div>
  );
}
