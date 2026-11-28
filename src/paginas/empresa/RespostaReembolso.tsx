import { useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Dialogo } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { reais } from './contas';
import './solicitacoes.css';

type Pagamento = components['schemas']['PagamentoDetalhado'];

/**
 * Resposta ao pedido de reembolso do tutor (RN39): aprovar devolve o valor (pelo Mercado Pago,
 * quando foi pago pelo app; no local, a equipe devolve) e negar pede a explicação. O tutor
 * recebe a resposta no app e por e-mail.
 */
export function RespostaReembolso({
  pagamento,
  aoFechar,
  aoResponder,
}: {
  pagamento: Pagamento | null;
  aoFechar: () => void;
  aoResponder: (aviso: string) => void;
}) {
  const [decisao, setDecisao] = useState<'aprovar' | 'negar'>('aprovar');
  const [resposta, setResposta] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (!pagamento) return null;
  const pagoPeloApp = !pagamento.noLocal && pagamento.metodo !== 'DINHEIRO';
  const negarSemMotivo = decisao === 'negar' && resposta.trim().length < 10;

  async function responder() {
    setEnviando(true);
    setErro(null);
    const { error } = await api.POST('/pagamentos/{pagamentoId}/reembolsos/resposta', {
      params: { path: { pagamentoId: pagamento!.id } },
      body: { aprovar: decisao === 'aprovar', ...(resposta.trim() ? { resposta: resposta.trim() } : {}) },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    aoResponder(
      decisao === 'aprovar'
        ? pagoPeloApp
          ? `Reembolso aprovado: o Mercado Pago devolve ${reais(pagamento!.valor)} a ${pagamento!.contraparte}.`
          : `Reembolso aprovado. Devolva ${reais(pagamento!.valor)} a ${pagamento!.contraparte} no local.`
        : `Reembolso negado. ${pagamento!.contraparte} recebeu a sua explicação.`,
    );
  }

  return (
    <Dialogo
      aberto
      titulo={`Pedido de reembolso de ${pagamento.contraparte}`}
      aoFechar={aoFechar}
      acoes={
        <>
          <Botao variante="texto" onClick={aoFechar}>
            Voltar
          </Botao>
          <Botao
            variante={decisao === 'aprovar' ? 'primaria' : 'perigo'}
            carregando={enviando}
            disabled={negarSemMotivo}
            onClick={() => void responder()}
          >
            {decisao === 'aprovar' ? `Aprovar e devolver ${reais(pagamento.valor)}` : 'Negar reembolso'}
          </Botao>
        </>
      }
    >
      <p>
        <strong>{reais(pagamento.valor)}</strong> · {pagamento.descricao}
        {pagamento.pet ? ` · ${pagamento.pet}` : ''}
      </p>
      <p className="reembolso__motivo">Motivo do tutor: “{pagamento.reembolso?.motivo}”</p>
      {erro && <Alerta tipo="erro" titulo="Resposta não registrada" mensagem={erro} />}
      <div className="pedido__modos" role="radiogroup" aria-label="Decisão">
        <button type="button" role="radio" aria-checked={decisao === 'aprovar'} aria-pressed={decisao === 'aprovar'} className="filtros__chip" onClick={() => setDecisao('aprovar')}>
          Aprovar
        </button>
        <button type="button" role="radio" aria-checked={decisao === 'negar'} aria-pressed={decisao === 'negar'} className="filtros__chip" onClick={() => setDecisao('negar')}>
          Negar
        </button>
      </div>
      <p className="campo__ajuda">
        {decisao === 'aprovar'
          ? pagoPeloApp
            ? 'O Mercado Pago devolve o valor inteiro na conta que recebeu: no Pix, na hora; no cartão, na fatura. O pagamento passa a cancelado e a conta volta a ficar em aberto.'
            : 'Foi pago no local: a devolução é feita aí, pela equipe. Fica registrado quem aprovou.'
          : 'Explique ao tutor por que o reembolso foi negado. Ele recebe a resposta no app e por e-mail.'}
      </p>
      <label className="admin__selecao">
        {decisao === 'aprovar' ? 'Mensagem ao tutor (opcional)' : 'Por que foi negado (vai para o tutor)'}
        <textarea rows={3} maxLength={500} value={resposta} onChange={(e) => setResposta(e.target.value)} />
      </label>
    </Dialogo>
  );
}
