import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { paths } from '../../api/esquema';
import { Alerta, Botao, ConfirmacaoDoisFatores } from '../../componentes';
import './recebimento.css';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';

type Situacao = paths['/empresas/{empresaId}/recebimentos']['get']['responses']['200']['content']['application/json'];

/**
 * Receber pelo app: a empresa conecta a conta do Mercado Pago dela e os pagamentos dos tutores
 * caem direto nela, com a taxa do Jaguara retida na hora. Sem conta conectada, o tutor paga no
 * local. A conta pode ser trocada ou desconectada quando a empresa quiser.
 */
export function RecebimentoDireto() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  // Para onde vai o dinheiro: só quem o Proprietário deixou configurar recebimentos.
  const podeEditar = usuario?.permissoes.includes('financeiro:configurar') ?? false;
  const [situacao, setSituacao] = useState<Situacao | null>(null);
  const [versao, setVersao] = useState(0);
  const [confirmar, setConfirmar] = useState<'conectar' | 'trocar' | 'desconectar' | null>(null);
  // Volta do Mercado Pago: /pagamentos?recebimento=conectado (ou erro).
  const [retorno] = useState(() => new URLSearchParams(window.location.search).get('recebimento'));

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api.GET('/empresas/{empresaId}/recebimentos', { params: { path: { empresaId } } }).then(({ data }) => {
      if (ativo && data) setSituacao(data);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, versao]);

  /** Conectar ou trocar: com o código, o Mercado Pago pede para entrar na conta que vai receber. */
  async function conectar(codigo: string): Promise<string | null> {
    const { data, error } = await api.POST('/empresas/{empresaId}/recebimentos/conexao', {
      params: { path: { empresaId }, header: { 'x-codigo-2fa': codigo } },
    });
    if (error || !data) return mensagemDoErro(error);
    window.location.assign(data.urlAutorizacao);
    return null;
  }

  async function desconectar(codigo: string): Promise<string | null> {
    const { error } = await api.DELETE('/empresas/{empresaId}/recebimentos', {
      params: { path: { empresaId }, header: { 'x-codigo-2fa': codigo } },
    });
    if (error) return mensagemDoErro(error);
    setConfirmar(null);
    setVersao((v) => v + 1);
    return null;
  }

  // Sem a situação (ou sem permissão para ela), a faixa não aparece.
  if (!situacao || typeof situacao.taxaPercentual !== 'number') return null;
  const taxa = situacao.taxaPercentual.toLocaleString('pt-BR');
  const data = situacao.conectadaEm ? ` em ${new Date(situacao.conectadaEm).toLocaleDateString('pt-BR')}` : '';
  const automaticos = situacao.planosAutomaticos;
  const avisoAutomaticos =
    automaticos > 0
      ? ` ${automaticos === 1 ? '1 plano com cobrança automática passa' : `${automaticos} planos com cobrança automática passam`} a ser pago mês a mês (o mês já pago continua valendo).`
      : '';

  return (
    <>
      {retorno === 'conectado' && <Alerta tipo="sucesso" titulo="Conta do Mercado Pago conectada" />}
      {retorno === 'erro' && (
        <Alerta tipo="erro" titulo="A conexão não foi concluída" mensagem="Tente de novo e autorize o Jaguara na tela do Mercado Pago." />
      )}
      <section className="recebimento" aria-labelledby="titulo-recebimento">
        <p className="recebimento__texto">
          <strong id="titulo-recebimento">Receber pelo app</strong>
          {situacao.simulado ? (
            <span>
              Pagamento simulado: o Jaguara ainda não ligou o Mercado Pago, então os pagamentos pelo app são aprovados na hora, sem dinheiro de verdade.
            </span>
          ) : !situacao.disponivel ? (
            <span>O recebimento pelo app ainda não foi liberado pelo Jaguara. Os tutores pagam no local.</span>
          ) : situacao.conectada ? (
            <span>
              Conta {situacao.contaGatewayId} do Mercado Pago conectada{data}: os pagamentos dos tutores caem direto nela.
              Taxa do Jaguara: {taxa}% por pagamento.
            </span>
          ) : (
            <span>
              Sem a conta do Mercado Pago conectada, os tutores pagam no local (use o Recebi no local). Taxa do Jaguara pelo
              app: {taxa}% por pagamento.
            </span>
          )}
        </p>
        {podeEditar &&
          !situacao.simulado &&
          situacao.disponivel &&
          (situacao.conectada ? (
            <span className="recebimento__acoes">
              <Botao variante="secundaria" icone="swap-horizontal" onClick={() => setConfirmar('trocar')}>
                Trocar de conta
              </Botao>
              <Botao variante="texto" onClick={() => setConfirmar('desconectar')}>
                Desconectar
              </Botao>
            </span>
          ) : (
            <Botao onClick={() => setConfirmar('conectar')}>Conectar o Mercado Pago</Botao>
          ))}
      </section>

      <ConfirmacaoDoisFatores
        aberto={confirmar !== null}
        titulo={
          confirmar === 'conectar'
            ? 'Conectar o Mercado Pago'
            : confirmar === 'trocar'
              ? 'Trocar a conta do Mercado Pago?'
              : 'Desconectar a conta do Mercado Pago?'
        }
        confirmar={confirmar === 'desconectar' ? 'Desconectar' : confirmar === 'trocar' ? 'Entrar na outra conta' : 'Continuar'}
        perigo={confirmar === 'desconectar'}
        aoConfirmar={(codigo) => (confirmar === 'desconectar' ? desconectar(codigo) : conectar(codigo))}
        aoFechar={() => setConfirmar(null)}
      >
        <p>
          {confirmar === 'conectar'
            ? 'O Mercado Pago vai pedir para entrar na conta que recebe os pagamentos dos tutores.'
            : confirmar === 'trocar'
              ? 'O Mercado Pago vai pedir para entrar na conta que passa a receber. Cobranças abertas na conta atual expiram e o tutor paga de novo.'
              : 'Os tutores deixam de pagar pelo app e passam a pagar no local.'}
          {confirmar !== 'conectar' && avisoAutomaticos}
        </p>
      </ConfirmacaoDoisFatores>
    </>
  );
}
