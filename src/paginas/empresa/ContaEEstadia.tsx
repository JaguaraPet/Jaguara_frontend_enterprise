import { useEffect, useState } from 'react';
import { enviarArquivo } from '../../api/arquivos';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { reais, SITUACAO_CONTA } from './contas';
import type { SituacaoConta } from './contas';
import { RecebimentoNoLocal } from './RecebimentoNoLocal';
import { hora } from './semana';
import './pagamentos.css';

type Registro = components['schemas']['RegistroDiario'];

interface Props {
  agendamento: {
    id?: string;
    status?: string;
    servicoNome?: string;
    petNome?: string;
    estadia?: boolean;
    entradaEm?: string;
    saidaEm?: string;
    dataHoraInicio?: string;
    situacaoPagamento?: SituacaoConta;
    saldo?: number;
  };
  podeRegistrarPagamento: boolean;
  podeAtender: boolean;
  /** A empresa pede pagamento antecipado (a conta em aberto vira alerta). */
  pagamentoAntecipado?: boolean;
  agora: number;
  aoMudar: (aviso: string) => void;
}

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Dentro do detalhe do compromisso: a conta (paga, a pagar ou parcial, com o "Recebi no local")
 * e, na hospedagem e na creche, a entrada, a saída e o diário que o tutor acompanha no app.
 */
export function ContaEEstadia({ agendamento: a, podeRegistrarPagamento, podeAtender, pagamentoAntecipado, agora, aoMudar }: Props) {
  const [recebendo, setRecebendo] = useState(false);
  const [diario, setDiario] = useState<Registro[] | null>(null);
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!a.estadia || !a.id) return;
    let ativo = true;
    void api
      .GET('/agendamentos/{agendamentoId}/diario', { params: { path: { agendamentoId: a.id } } })
      .then(({ data }) => {
        if (ativo) setDiario(data ?? []);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [a.estadia, a.id, versao]);

  const situacao = a.situacaoPagamento;
  const saldo = a.saldo ?? 0;
  const ativo = a.status === 'AGENDADO' || a.status === 'REALIZADO';
  const chegouODia = !!a.dataHoraInicio && new Date(a.dataHoraInicio).setHours(0, 0, 0, 0) <= agora;

  async function marcar(rota: 'entrada' | 'saida') {
    setEnviando(true);
    setErro(null);
    const caminho = rota === 'entrada' ? '/agendamentos/{agendamentoId}/entrada' : '/agendamentos/{agendamentoId}/saida';
    const { error } = await api.POST(caminho, { params: { path: { agendamentoId: a.id! } } });
    setEnviando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    aoMudar(
      rota === 'entrada'
        ? `Entrada de ${a.petNome ?? 'pet'} registrada. O tutor foi avisado no app.`
        : `Saída de ${a.petNome ?? 'pet'} registrada. A estadia foi fechada e a conta lançada.`,
    );
  }

  async function escrever() {
    if (texto.trim().length < 2) {
      setErro('Escreva como o pet está.');
      return;
    }
    setEnviando(true);
    setErro(null);
    const { data, error } = await api.POST('/agendamentos/{agendamentoId}/diario', {
      params: { path: { agendamentoId: a.id! } },
      body: { texto: texto.trim(), ...(foto ? { foto: { nomeArquivo: foto.name, tamanhoBytes: foto.size } } : {}) },
    });
    if (error || !data) {
      setEnviando(false);
      setErro(mensagemDoErro(error));
      return;
    }
    if (foto && data.urlEnvioFoto) await enviarArquivo(data.urlEnvioFoto, foto);
    setEnviando(false);
    setTexto('');
    setFoto(null);
    setVersao((v) => v + 1);
  }

  return (
    <div className="conta-estadia">
      {erro && <Alerta tipo="erro" titulo="Não deu certo" mensagem={erro} />}

      {situacao && ativo && (
        <section className="conta-estadia__bloco" aria-label="Conta">
          <h3>Conta</h3>
          <p className="conta-estadia__linha">
            <span className={`conta-situacao conta-situacao--${situacao.toLowerCase()}`}>{SITUACAO_CONTA[situacao]}</span>
            {saldo > 0 && <span>Falta {reais(saldo)}</span>}
            {situacao === 'PARCIAL' && <span className="conta-estadia__dica">Parte já foi paga; o resto são adicionais ou o saldo.</span>}
            {situacao === 'A_PAGAR' && pagamentoAntecipado && a.status === 'AGENDADO' && (
              <span className="conta-estadia__dica">Esperando o pagamento antecipado pelo app.</span>
            )}
            {podeRegistrarPagamento && saldo > 0 && (
              <Botao variante="texto" className="botao--compacto" icone="cash-multiple" onClick={() => setRecebendo(true)}>
                Recebi no local
              </Botao>
            )}
          </p>
        </section>
      )}

      {a.estadia && (
        <section className="conta-estadia__bloco" aria-label="Estadia">
          <h3>Estadia</h3>
          <p className="conta-estadia__linha">
            {a.entradaEm ? <span>Entrada: {quando(a.entradaEm)}</span> : <span>Entrada ainda não registrada</span>}
            {a.saidaEm && <span>· Saída: {quando(a.saidaEm)}</span>}
            {podeAtender && a.status === 'AGENDADO' && !a.entradaEm && chegouODia && (
              <Botao carregando={enviando} className="botao--compacto" icone="check" onClick={() => void marcar('entrada')}>
                Registrar entrada
              </Botao>
            )}
            {podeAtender && a.status === 'AGENDADO' && a.entradaEm && (
              <Botao carregando={enviando} className="botao--compacto" icone="logout" onClick={() => void marcar('saida')}>
                Registrar saída
              </Botao>
            )}
          </p>
          <h4>Diário da estadia</h4>
          {diario === null ? (
            <p role="status">Carregando…</p>
          ) : diario.length === 0 ? (
            <p className="conta-estadia__dica">Nada no diário ainda. O que a equipe escrever aqui aparece no app do tutor.</p>
          ) : (
            <ul className="conta-estadia__diario">
              {diario.map((r) => (
                <li key={r.id}>
                  <span className="conta-estadia__quando">
                    {hora(r.criadoEm)} · {r.autor}
                  </span>
                  <p>{r.texto}</p>
                  {r.fotoUrl && <img src={r.fotoUrl} alt={`Foto do diário de ${a.petNome ?? 'pet'}`} loading="lazy" />}
                </li>
              ))}
            </ul>
          )}
          {podeAtender && a.status === 'AGENDADO' && a.entradaEm && (
            <div className="conta-estadia__escrever">
              <label className="admin__selecao">
                Como {a.petNome ?? 'o pet'} está
                <textarea rows={2} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} />
              </label>
              <label className="admin__selecao">
                Foto (opcional)
                <input type="file" accept="image/*" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
              </label>
              <Botao variante="secundaria" carregando={enviando} onClick={() => void escrever()}>
                Escrever no diário
              </Botao>
            </div>
          )}
        </section>
      )}

      <RecebimentoNoLocal
        alvo={recebendo && a.id ? { agendamentoId: a.id } : null}
        descricao={`${a.servicoNome ?? 'Atendimento'} · ${a.petNome ?? 'pet'}`}
        saldo={saldo}
        aoFechar={() => setRecebendo(false)}
        aoRegistrar={(aviso) => {
          setRecebendo(false);
          aoMudar(aviso);
        }}
      />
    </div>
  );
}
