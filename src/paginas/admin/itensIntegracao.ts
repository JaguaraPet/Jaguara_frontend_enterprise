import type { components } from '../../api/esquema';

/** Tipos de integração e eventos de webhook da administração (UC-27, UC-30). */
type Tipo = NonNullable<components['schemas']['Integracao']['tipo']>;

export const TIPOS_INTEGRACAO: { valor: Tipo; rotulo: string }[] = [
  { valor: 'CALENDARIO', rotulo: 'Calendário' },
  { valor: 'PAGAMENTO', rotulo: 'Pagamento' },
  { valor: 'PLATAFORMA_VETERINARIA', rotulo: 'Plataforma veterinária' },
  { valor: 'NOTIFICACAO', rotulo: 'Notificação' },
  { valor: 'OUTRA', rotulo: 'Outra' },
];


export type EventoWebhook =
  | 'solicitacao.criada'
  | 'solicitacao.status_alterado'
  | 'agendamento.criado'
  | 'agendamento.cancelado'
  | 'atendimento.finalizado'
  | 'pagamento.confirmado';

export const EVENTOS_WEBHOOK: { valor: EventoWebhook; rotulo: string }[] = [
  { valor: 'solicitacao.criada', rotulo: 'Solicitação criada' },
  { valor: 'solicitacao.status_alterado', rotulo: 'Solicitação respondida' },
  { valor: 'agendamento.criado', rotulo: 'Agendamento criado' },
  { valor: 'agendamento.cancelado', rotulo: 'Agendamento cancelado' },
  { valor: 'atendimento.finalizado', rotulo: 'Atendimento finalizado' },
  { valor: 'pagamento.confirmado', rotulo: 'Pagamento confirmado' },
];

