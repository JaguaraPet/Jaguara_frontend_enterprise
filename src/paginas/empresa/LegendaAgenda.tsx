import { Icone } from '../../componentes';
import type { NomeIcone } from '../../componentes';

/** O que cada marca dos cartões da agenda quer dizer: a mesma lista na legenda e no detalhe. */
export const MARCAS_DA_AGENDA: { icone: NomeIcone; classe: string; texto: string; explicacao: string }[] = [
  {
    icone: 'clipboard-text-clock-outline',
    classe: 'acao',
    texto: 'Registrar',
    explicacao: 'O horário já chegou: abre o registro do atendimento (procedimentos, vacina, exame, receita).',
  },
  {
    icone: 'file-document-outline',
    classe: 'acao-ver',
    texto: 'Ver',
    explicacao: 'O atendimento já foi registrado: abre o que foi feito.',
  },
  { icone: 'check', classe: 'confirmado', texto: 'Confirmado', explicacao: 'O tutor confirmou a presença pelo lembrete do app.' },
  {
    icone: 'clock-outline',
    classe: 'aguardando',
    texto: 'Remarcado',
    explicacao: 'A empresa mudou o horário e o tutor ainda não aceitou no app.',
  },
  { icone: 'check-circle', classe: 'realizado', texto: 'Realizado', explicacao: 'O atendimento aconteceu e foi registrado.' },
  { icone: 'alert-outline', classe: 'nao_compareceu', texto: 'Não compareceu', explicacao: 'O pet não veio no horário marcado.' },
  { icone: 'close', classe: 'cancelado', texto: 'Cancelado', explicacao: 'O horário ficou livre de novo.' },
  { icone: 'cash-multiple', classe: 'pago', texto: 'Pago', explicacao: 'A conta do atendimento já foi paga, pelo app ou no local.' },
  {
    icone: 'cash-multiple',
    classe: 'a_pagar',
    texto: 'Esperando pagamento',
    explicacao: 'A empresa pede pagamento antecipado e o tutor ainda não pagou pelo app.',
  },
  { icone: 'bed', classe: 'hospedado', texto: 'Hospedado', explicacao: 'Estadia com a entrada registrada: o pet está aqui agora.' },
  { icone: 'paw', classe: 'detalhe', texto: 'Pet e tutor', explicacao: 'Quem vem e quem é o responsável.' },
  { icone: 'stethoscope', classe: 'detalhe', texto: 'Profissional', explicacao: 'Quem atende; sem profissional, aparece a sala.' },
];

/** Legenda dos ícones da agenda, aberta por um botão no topo (não ocupa a tela o tempo todo). */
export function LegendaAgenda() {
  return (
    <details className="agenda__legenda">
      <summary>
        <Icone nome="help-circle-outline" tamanho={18} />
        Legenda
      </summary>
      <div className="agenda__legenda-caixa">
        <p className="agenda__legenda-titulo">O que cada ícone quer dizer</p>
        <ul>
          {MARCAS_DA_AGENDA.map((m) => (
            <li key={m.texto}>
              <span className={`agenda__marca agenda__marca--${m.classe}`} aria-hidden="true">
                <Icone nome={m.icone} tamanho={13} />
              </span>
              <span>
                <strong>{m.texto}</strong> {m.explicacao}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
