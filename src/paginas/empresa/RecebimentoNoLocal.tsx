import { useEffect, useState } from 'react';
import { enviarArquivo } from '../../api/arquivos';
import { api } from '../../api/cliente';
import { Alerta, Botao, Campo, Dialogo, FotoOuArquivo } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { reais } from './contas';
import type { AlvoConta } from './contas';
import './pagamentos.css';

interface Props {
  /** O que foi pago; null fecha a janela. */
  alvo: AlvoConta | null;
  descricao: string;
  saldo: number;
  aoFechar: () => void;
  /** Registrado: a tela recarrega a conta e mostra o aviso. */
  aoRegistrar: (aviso: string) => void;
}

const FORMAS = [
  { valor: 'DINHEIRO', rotulo: 'Dinheiro' },
  { valor: 'PIX', rotulo: 'PIX' },
  { valor: 'CARTAO_CREDITO', rotulo: 'Crédito' },
  { valor: 'CARTAO_DEBITO', rotulo: 'Débito' },
] as const;
type Forma = (typeof FORMAS)[number]['valor'];

const ACEITOS = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

/**
 * "Recebi no local": a equipe marca que recebeu (dinheiro, Pix ou maquininha) com a prova, o
 * comprovante (foto tirada na hora pela câmera, foto salva ou PDF) ou, sem ele, uma justificativa. Fica gravado quem marcou e quando,
 * e entra no relatório de recebimentos no local, para não virar recebimento sem controle.
 */
export function RecebimentoNoLocal({ alvo, descricao, saldo, aoFechar, aoRegistrar }: Props) {
  const [valor, setValor] = useState('');
  const [forma, setForma] = useState<Forma>('DINHEIRO');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [justificativa, setJustificativa] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!alvo) return;
    setValor(saldo.toFixed(2).replace('.', ','));
    setForma('DINHEIRO');
    setArquivo(null);
    setJustificativa('');
    setErro(null);
  }, [alvo, saldo]);

  async function registrar() {
    if (!alvo) return;
    const numero = Number(valor.replace(/\./g, '').replace(',', '.'));
    if (!(numero > 0)) {
      setErro('Informe o valor recebido.');
      return;
    }
    if (arquivo && !ACEITOS.includes(arquivo.type)) {
      setErro('Envie o comprovante como foto (JPG, PNG ou WEBP) ou PDF.');
      return;
    }
    if (!arquivo && justificativa.trim().length < 10) {
      setErro('Sem comprovante, conte por que (pelo menos 10 letras), por exemplo: "pagou em dinheiro, sem recibo".');
      return;
    }
    setEnviando(true);
    setErro(null);
    const { data, error } = await api.POST('/pagamentos/no-local', {
      body: {
        ...alvo,
        valor: numero,
        metodo: forma,
        ...(justificativa.trim() ? { justificativa: justificativa.trim() } : {}),
        ...(arquivo ? { comprovante: arquivo.type as 'image/jpeg' } : {}),
      },
    });
    if (error || !data) {
      setEnviando(false);
      setErro(mensagemDoErro(error));
      return;
    }
    const comprovanteFoi = !arquivo || !data.urlEnvioComprovante || (await enviarArquivo(data.urlEnvioComprovante, arquivo));
    setEnviando(false);
    aoRegistrar(
      comprovanteFoi
        ? `Recebimento de ${reais(numero)} registrado`
        : `Recebimento de ${reais(numero)} registrado, mas o comprovante não subiu. Escreva a justificativa num novo registro se precisar.`,
    );
  }

  return (
    <Dialogo
      aberto={!!alvo}
      titulo="Recebi no local"
      aoFechar={aoFechar}
      acoes={
        <>
          <Botao variante="texto" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao carregando={enviando} onClick={() => void registrar()}>
            Registrar recebimento
          </Botao>
        </>
      }
    >
      <p className="recebimento-local__conta">
        {descricao} · falta <strong>{reais(saldo)}</strong>
      </p>
      {erro && <Alerta tipo="erro" titulo="Não registrado" mensagem={erro} />}
      <div className="recebimento-local__campos">
        <Campo rotulo="Valor recebido (R$)" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
        <fieldset className="recebimento-local__formas">
          <legend>Como pagou</legend>
          {FORMAS.map((f) => (
            <label key={f.valor} className="filtros__chip recebimento-local__forma" data-marcado={forma === f.valor}>
              <input type="radio" name="forma" value={f.valor} checked={forma === f.valor} onChange={() => setForma(f.valor)} />
              {f.rotulo}
            </label>
          ))}
        </fieldset>
        <FotoOuArquivo
          rotulo="Comprovante (foto ou PDF da maquininha, do Pix ou do recibo)"
          aceitos={ACEITOS}
          arquivo={arquivo}
          aoMudar={setArquivo}
        />
        <label className="admin__selecao">
          {arquivo ? 'Observação (opcional)' : 'Justificativa (obrigatória sem comprovante)'}
          <textarea rows={2} maxLength={500} value={justificativa} onChange={(e) => setJustificativa(e.target.value)} />
        </label>
      </div>
      <p className="recebimento-local__nota">Fica registrado quem marcou e quando, e entra no relatório de recebimentos no local.</p>
    </Dialogo>
  );
}
