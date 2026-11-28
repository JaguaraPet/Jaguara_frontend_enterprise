import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo } from '../../componentes';
import { Janela } from '../../componentes/Janela';
import { mensagemDoErro } from '../admin/erros';
import './catalogo.css';
import './pets.css';
import './solicitacoes.css';

type Estoque = components['schemas']['EstoqueDoProduto'];
type Tipo = 'ENTRADA' | 'SAIDA' | 'CONTAGEM';

const TIPOS: { valor: Tipo; rotulo: string; ajuda: string }[] = [
  { valor: 'ENTRADA', rotulo: 'Entrada', ajuda: 'Chegou mercadoria (compra do fornecedor, devolução).' },
  { valor: 'SAIDA', rotulo: 'Saída', ajuda: 'Saiu sem venda (perda, vencido, uso na loja ou na clínica).' },
  { valor: 'CONTAGEM', rotulo: 'Contagem', ajuda: 'Contou a prateleira: o saldo passa a ser o que foi contado.' },
];

const MOTIVOS: Record<Tipo, string[]> = {
  ENTRADA: ['Compra do fornecedor', 'Devolução de cliente', 'Transferência de outra loja'],
  SAIDA: ['Perda ou avaria', 'Produto vencido', 'Uso interno (banho, clínica)', 'Doação ou brinde'],
  CONTAGEM: ['Contagem do estoque', 'Inventário do mês'],
};

const ROTULO_MOVIMENTO: Record<string, string> = {
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
  CONTAGEM: 'Contagem',
  VENDA: 'Venda',
  RESERVA: 'Reserva pelo app',
  DEVOLUCAO: 'Devolução',
};

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

/** "+3" ou "−2": a quantidade com o sinal, para ler de relance. */
const comSinal = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/**
 * Estoque de um produto numa janela: o saldo, a entrada, a saída e a contagem feitas à mão (com o
 * motivo) e o histórico de tudo, inclusive as vendas, as reservas do app e as devoluções.
 */
export function EstoqueDoProduto({
  produtoId,
  nome,
  aberto,
  aoFechar,
  aoMudar,
}: {
  produtoId: string;
  nome: string;
  aberto: boolean;
  aoFechar: () => void;
  /** O saldo mudou: a lista de produtos atualiza. */
  aoMudar?: (saldo: number) => void;
}) {
  const [estoque, setEstoque] = useState<Estoque | null>(null);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [tipo, setTipo] = useState<Tipo>('ENTRADA');
  const [quantidade, setQuantidade] = useState('');
  const [motivo, setMotivo] = useState(MOTIVOS.ENTRADA[0]);
  const [outro, setOutro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);

  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    void api.GET('/produtos/{produtoId}/estoque', { params: { path: { produtoId } } }).then(({ data, error }) => {
      if (!vivo) return;
      if (error) setErroCarga(mensagemDoErro(error));
      else setEstoque(data ?? null);
    });
    return () => {
      vivo = false;
    };
  }, [aberto, produtoId]);

  const n = Math.round(Number(quantidade.replace(',', '.')));
  const valido = quantidade.trim() !== '' && Number.isFinite(n) && n >= 0 && (tipo === 'CONTAGEM' || n > 0);
  const saldo = estoque?.saldo;
  const depois = saldo === undefined || !valido ? null : tipo === 'ENTRADA' ? saldo + n : tipo === 'SAIDA' ? saldo - n : n;
  const motivoFinal = motivo === 'Outro' ? outro.trim() : motivo;

  function escolherTipo(t: Tipo) {
    setTipo(t);
    setMotivo(MOTIVOS[t][0]);
    setOutro('');
    setAviso(null);
  }

  async function registrar(evento: FormEvent) {
    evento.preventDefault();
    if (!valido) return;
    setEnviando(true);
    setAviso(null);
    const { data, error } = await api.POST('/produtos/{produtoId}/estoque', {
      params: { path: { produtoId } },
      body: { tipo, quantidade: n, ...(motivoFinal ? { motivo: motivoFinal } : {}) },
    });
    setEnviando(false);
    if (error || !data) {
      setAviso({ tipo: 'erro', titulo: 'Estoque não alterado', mensagem: mensagemDoErro(error) });
      return;
    }
    setEstoque(data);
    setQuantidade('');
    setAviso({
      tipo: 'sucesso',
      titulo: `${TIPOS.find((t) => t.valor === tipo)!.rotulo} registrada: agora há ${data.saldo ?? 0} ${data.saldo === 1 ? 'unidade' : 'unidades'}`,
    });
    aoMudar?.(data.saldo ?? 0);
  }

  const baixo = saldo !== undefined && estoque?.estoqueMinimo !== undefined && saldo <= estoque.estoqueMinimo;

  return (
    <Janela aberto={aberto} aoFechar={aoFechar} titulo={`Estoque: ${nome}`}>
      <div className="estoque">
        {erroCarga ? (
          <Alerta tipo="erro" titulo="Estoque indisponível" mensagem={erroCarga} />
        ) : !estoque ? (
          <p role="status">Carregando…</p>
        ) : saldo === undefined ? (
          <Alerta
            tipo="info"
            titulo="Este produto não tem controle de estoque"
            mensagem="Ligue Controlar o estoque pelo Jaguara no cadastro do produto para registrar entradas, saídas e contagens."
          />
        ) : (
          <>
            <div className="estoque__saldo">
              <strong>{saldo}</strong>
              <span>
                {saldo === 1 ? 'unidade' : 'unidades'} agora
                {estoque.estoqueMinimo !== undefined && ` · aviso com ${estoque.estoqueMinimo} ou menos`}
              </span>
              {saldo === 0 ? (
                <span className="estoque__etiqueta estoque__etiqueta--zero">Esgotado no app</span>
              ) : (
                baixo && <span className="estoque__etiqueta">Estoque baixo</span>
              )}
            </div>

            <form className="estoque__form" onSubmit={(e) => void registrar(e)} aria-label="Movimentar o estoque">
              <div className="pedido__modos" role="group" aria-label="Tipo de movimentação">
                {TIPOS.map((t) => (
                  <button key={t.valor} type="button" className="filtros__chip" aria-pressed={tipo === t.valor} onClick={() => escolherTipo(t.valor)}>
                    {t.rotulo}
                  </button>
                ))}
              </div>
              <p className="campo__ajuda">{TIPOS.find((t) => t.valor === tipo)!.ajuda}</p>
              <div className="estoque__campos">
                <Campo
                  rotulo={tipo === 'CONTAGEM' ? 'Quantas há na prateleira' : tipo === 'ENTRADA' ? 'Quantas entraram' : 'Quantas saíram'}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  required
                />
                <label className="admin__selecao">
                  Motivo
                  <select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                    {[...MOTIVOS[tipo], 'Outro'].map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                {motivo === 'Outro' && (
                  <Campo rotulo="Qual o motivo" value={outro} maxLength={200} onChange={(e) => setOutro(e.target.value)} required={tipo === 'SAIDA'} />
                )}
              </div>
              {depois !== null && (
                <p className={depois < 0 ? 'campo__erro' : 'estoque__previa'}>
                  {depois < 0 ? `Só há ${saldo}: a saída não pode ser maior.` : `Fica com ${depois} ${depois === 1 ? 'unidade' : 'unidades'}.`}
                </p>
              )}
              {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
              <div className="admin__acoes">
                <Botao type="submit" carregando={enviando} disabled={!valido || (depois ?? 0) < 0 || (motivo === 'Outro' && tipo === 'SAIDA' && !outro.trim())}>
                  {`Registrar ${TIPOS.find((t) => t.valor === tipo)!.rotulo.toLowerCase()}`}
                </Botao>
              </div>
            </form>
          </>
        )}

        {estoque && estoque.movimentos.length > 0 && (
          <section className="estoque__historico" aria-label="Histórico do estoque">
            <h3>Histórico</h3>
            <div className="historico__tabela">
              <table className="tabela-responsiva">
                <thead>
                  <tr>
                    <th scope="col">Quando</th>
                    <th scope="col">O quê</th>
                    <th scope="col">Quantidade</th>
                    <th scope="col">Saldo</th>
                    <th scope="col">Quem</th>
                    <th scope="col">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {estoque.movimentos.map((m) => (
                    <tr key={m.id}>
                      <td data-rotulo="Quando">{quando(m.criadoEm)}</td>
                      <td data-rotulo="O quê">{ROTULO_MOVIMENTO[m.tipo] ?? m.tipo}</td>
                      <td data-rotulo="Quantidade" className={m.quantidade < 0 ? 'estoque__sai' : 'estoque__entra'}>
                        {comSinal(m.quantidade)}
                      </td>
                      <td data-rotulo="Saldo">{m.saldo}</td>
                      <td data-rotulo="Quem">{m.quem ?? '—'}</td>
                      <td data-rotulo="Motivo">
                        {m.motivo ?? ''}
                        {m.pedido && ` · pedido ${m.pedido}`}
                        {m.agendamentoId && (
                          <>
                            {' · '}
                            <Link to={`/agenda/${m.agendamentoId}/atendimento`}>ver atendimento</Link>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </Janela>
  );
}
