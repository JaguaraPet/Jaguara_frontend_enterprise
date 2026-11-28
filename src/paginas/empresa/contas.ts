import type { components } from '../../api/esquema';

export type SituacaoConta = components['schemas']['SituacaoConta'];
export type Conta = components['schemas']['Conta'];

export const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Nome curto de cada forma de pagamento, igual em todas as telas. */
export const METODO: Record<string, string> = {
  PIX: 'PIX',
  CARTAO_CREDITO: 'Crédito',
  CARTAO_DEBITO: 'Débito',
  BOLETO: 'Boleto',
  DINHEIRO: 'Dinheiro',
  MERCADO_PAGO: 'Mercado Pago',
};

/** Como a conta aparece nas listas e nos cartões. */
export const SITUACAO_CONTA: Record<SituacaoConta, string> = {
  PAGA: 'Pago',
  PARCIAL: 'Falta parte',
  A_PAGAR: 'A pagar',
  SEM_VALOR: 'Sem custo',
};

export const TIPO_CONTA: Record<Conta['tipo'], string> = {
  ATENDIMENTO: 'Atendimento',
  PEDIDO: 'Pedido de produtos',
  PACOTE: 'Pacote de diárias',
  PLANO: 'Mensalidade de plano',
};

/** Alvo do recebimento: o atendimento (agendamento), o pedido, o pacote ou a mensalidade do plano. */
export type AlvoConta =
  | { agendamentoId: string }
  | { pedidoId: string }
  | { pacoteId: string }
  | { assinaturaClienteId: string };

export function alvoDaConta(c: Pick<Conta, 'tipo' | 'id'>): AlvoConta {
  if (c.tipo === 'PEDIDO') return { pedidoId: c.id };
  if (c.tipo === 'PACOTE') return { pacoteId: c.id };
  if (c.tipo === 'PLANO') return { assinaturaClienteId: c.id };
  return { agendamentoId: c.id };
}
