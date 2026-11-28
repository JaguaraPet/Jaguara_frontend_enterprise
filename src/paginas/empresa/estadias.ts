import type { components } from '../../api/esquema';
import type { Servico } from './itensCatalogo';

type Horario = components['schemas']['HorarioAtuacao'];

const DIAS: { valor: Horario['diaSemana']; curto: string }[] = [
  { valor: 'SEGUNDA', curto: 'Seg' },
  { valor: 'TERCA', curto: 'Ter' },
  { valor: 'QUARTA', curto: 'Qua' },
  { valor: 'QUINTA', curto: 'Qui' },
  { valor: 'SEXTA', curto: 'Sex' },
  { valor: 'SABADO', curto: 'Sáb' },
  { valor: 'DOMINGO', curto: 'Dom' },
];

/** "Entrada a partir das 14:00 · saída até as 12:00 do dia seguinte", ou a hora livre. */
export function textoDaJanela(s: Pick<Servico, 'horaEntrada' | 'horaSaida' | 'categoria' | 'duracaoMinutos'>): string {
  if (s.horaEntrada && s.horaSaida) {
    const diaSeguinte = s.horaSaida <= s.horaEntrada;
    return `Entrada a partir das ${s.horaEntrada} · saída até as ${s.horaSaida}${diaSeguinte ? ' do dia seguinte' : ' do mesmo dia'}`;
  }
  return s.categoria === 'HOSPEDAGEM'
    ? 'Sem horário fixo: o tutor escolhe a hora de chegada; cada diária é uma noite'
    : `Sem horário fixo: o tutor escolhe a hora de chegada; cada diária dura ${Math.round(s.duracaoMinutos / 60)} h`;
}

/** Horário da turma por dia da semana, juntando os dias iguais ("Seg a Sex 07:00–19:00 · Sáb 08:00–13:00"). */
export function resumoDaSemana(horarios: Horario[]): string {
  const faixa = (d: Horario['diaSemana']) =>
    horarios
      .filter((h) => h.diaSemana === d)
      .map((h) => `${h.horaInicio}–${h.horaFim}`)
      .sort()
      .join(', ');
  const grupos: { de: string; ate: string; faixa: string }[] = [];
  for (const d of DIAS) {
    const f = faixa(d.valor);
    if (!f) continue;
    const ultimo = grupos[grupos.length - 1];
    const anterior = DIAS[DIAS.indexOf(d) - 1];
    if (ultimo && ultimo.faixa === f && anterior && ultimo.ate === anterior.curto) ultimo.ate = d.curto;
    else grupos.push({ de: d.curto, ate: d.curto, faixa: f });
  }
  return grupos.map((g) => `${g.de === g.ate ? g.de : `${g.de} a ${g.ate}`} ${g.faixa}`).join(' · ');
}
