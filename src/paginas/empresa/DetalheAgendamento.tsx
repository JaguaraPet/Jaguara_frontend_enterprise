import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Dialogo, Icone } from '../../componentes';
import { ContaEEstadia } from './ContaEEstadia';
import { MARCAS_DA_AGENDA } from './LegendaAgenda';
import { mensagemDoErro } from '../admin/erros';
import { hora } from './semana';
import '../admin/admin.css';

export type AgendamentoDaAgenda = components['schemas']['Agendamento'] & {
  servicoNome?: string;
  petNome?: string;
  tutorNome?: string;
  profissionalNome?: string;
  recursoNome?: string;
  /** Profissionais e recursos a mais, pelo nome. */
  outrosNomes?: string[];
  situacaoPagamento?: components['schemas']['SituacaoConta'];
  saldo?: number;
};
type Detalhe = components['schemas']['AgendamentoDetalhe'];

export interface Opcao {
  id: string;
  nome: string;
}

interface Props {
  agendamento: AgendamentoDaAgenda | null;
  /** Tem a permissão agenda:editar. */
  podeEditar: boolean;
  profissionais: Opcao[];
  recursos: Opcao[];
  agora: number;
  aoFechar: () => void;
  /** Remarcado ou cancelado: a agenda recarrega e mostra o aviso. */
  aoMudar: (aviso: string) => void;
  /** Tem pagamento:registrar (o "Recebi no local"). */
  podeRegistrarPagamento?: boolean;
  /** Tem atendimento:editar (entrada, saída e diário da estadia). */
  podeAtender?: boolean;
  pagamentoAntecipado?: boolean;
}

const SITUACAO: Record<string, string> = {
  AGENDADO: 'Agendado',
  CANCELADO: 'Cancelado',
  REALIZADO: 'Realizado',
  NAO_COMPARECEU: 'Não compareceu',
};

const formatoData = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });

/** AAAA-MM-DD e HH:MM no fuso do navegador, para os campos de data e hora. */
function partes(iso: string): { dia: string; horario: string } {
  const d = new Date(iso);
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return {
    dia: `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`,
    horario: `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`,
  };
}

/**
 * Detalhe de um agendamento da Agenda (UC-24, passos 5 e 6) numa janela: ver os dados, remarcar
 * (FA3, com o conflito da FA4) e cancelar com confirmação e motivo (FA5 e FA6). O tutor recebe o
 * aviso por e-mail nas duas mudanças.
 */
export function DetalheAgendamento({
  agendamento,
  podeEditar,
  profissionais,
  recursos,
  agora,
  aoFechar,
  aoMudar,
  podeRegistrarPagamento = false,
  podeAtender = false,
  pagamentoAntecipado = false,
}: Props) {
  const [modo, setModo] = useState<'ver' | 'remarcar' | 'cancelar'>('ver');
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  const [form, setForm] = useState({ dia: '', horario: '', profissionalId: '', recursoId: '' });
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const id = agendamento?.id;
  useEffect(() => {
    if (!id) return;
    let ativo = true;
    void api
      .GET('/agendamentos/{agendamentoId}', { params: { path: { agendamentoId: id } } })
      .then(({ data }) => {
        if (ativo) setDetalhe(data ?? null);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [id]);

  if (!agendamento) return <Dialogo aberto={false} titulo="" aoFechar={aoFechar} acoes={null} />;

  const a = agendamento;
  const inicio = a.dataHoraInicio ?? '';
  const fim = a.dataHoraFim ?? inicio;
  const futuro = !!inicio && new Date(inicio).getTime() > agora;
  const podeMudar = podeEditar && a.status === 'AGENDADO' && futuro;
  const titulo = `${a.servicoNome ?? 'Serviço'} · ${a.petNome ?? 'Pet'}`;

  function fechar() {
    setModo('ver');
    setErro(null);
    setMotivo('');
    setDetalhe(null);
    aoFechar();
  }

  function abrirRemarcar() {
    const p = partes(inicio);
    setForm({ dia: p.dia, horario: p.horario, profissionalId: a.profissionalId ?? '', recursoId: a.recursoId ?? '' });
    setErro(null);
    setModo('remarcar');
  }

  async function remarcar(evento: FormEvent) {
    evento.preventDefault();
    const novoInicio = new Date(`${form.dia}T${form.horario}:00`);
    if (Number.isNaN(novoInicio.getTime())) {
      setErro('Informe o dia e o horário.');
      return;
    }
    const duracao = new Date(fim).getTime() - new Date(inicio).getTime();
    setEnviando(true);
    setErro(null);
    const { data: remarcado, error } = await api.PATCH('/agendamentos/{agendamentoId}', {
      params: { path: { agendamentoId: a.id! } },
      body: {
        dataHoraInicio: novoInicio.toISOString(),
        dataHoraFim: new Date(novoInicio.getTime() + duracao).toISOString(),
        profissionalId: form.profissionalId || undefined,
        recursoId: form.recursoId || undefined,
      },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    fechar();
    // Tutor com o app: o novo horário espera o aceite dele; sem app, a clínica combina por telefone.
    aoMudar(
      `Agendamento remarcado para ${formatoData.format(novoInicio)}, às ${hora(novoInicio.toISOString())}. ` +
        (remarcado?.remarcadoDe
          ? 'O tutor recebeu o aviso no app e precisa aceitar o novo horário.'
          : 'O tutor foi avisado por e-mail.'),
    );
  }

  async function cancelar() {
    setEnviando(true);
    setErro(null);
    const { error } = await api.POST('/agendamentos/{agendamentoId}/cancelamento', {
      params: { path: { agendamentoId: a.id! } },
      body: { motivo: motivo.trim() || undefined },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    fechar();
    aoMudar('Agendamento cancelado. O horário ficou livre e o tutor foi avisado por e-mail.');
  }

  if (modo === 'remarcar') {
    return (
      <Dialogo
        aberto
        titulo={`Remarcar ${titulo}`}
        aoFechar={fechar}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setModo('ver')}>
              Voltar
            </Botao>
            <Botao type="submit" form="form-remarcar" carregando={enviando}>
              Remarcar
            </Botao>
          </>
        }
      >
        {erro && <Alerta tipo="erro" titulo="Não foi possível remarcar" mensagem={erro} />}
        <form id="form-remarcar" className="detalhe-agendamento__form" onSubmit={(e) => void remarcar(e)} aria-label="Remarcar">
          <Campo rotulo="Dia" type="date" value={form.dia} onChange={(e) => setForm({ ...form, dia: e.target.value })} required />
          <Campo
            rotulo="Horário"
            type="time"
            step={300}
            value={form.horario}
            onChange={(e) => setForm({ ...form, horario: e.target.value })}
            required
          />
          {profissionais.length > 0 && (
            <label className="admin__selecao">
              Profissional
              <select value={form.profissionalId} onChange={(e) => setForm({ ...form, profissionalId: e.target.value })}>
                <option value="">Sem profissional definido</option>
                {profissionais.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          {recursos.length > 0 && (
            <label className="admin__selecao">
              Sala ou equipamento
              <select value={form.recursoId} onChange={(e) => setForm({ ...form, recursoId: e.target.value })}>
                <option value="">Sem sala ou equipamento</option>
                {recursos.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
        </form>
        <p className="detalhe-agendamento__nota">A duração continua a mesma. Se houver conflito, o horário não muda.</p>
      </Dialogo>
    );
  }

  if (modo === 'cancelar') {
    return (
      <Dialogo
        aberto
        titulo={`Cancelar ${titulo}?`}
        aoFechar={fechar}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setModo('ver')}>
              Voltar
            </Botao>
            <Botao variante="perigo" carregando={enviando} onClick={() => void cancelar()}>
              Cancelar agendamento
            </Botao>
          </>
        }
      >
        {erro && <Alerta tipo="erro" titulo="Não foi possível cancelar" mensagem={erro} />}
        <p>
          {formatoData.format(new Date(inicio))}, às {hora(inicio)}. O horário fica livre na agenda e o tutor recebe o aviso
          por e-mail.
        </p>
        <label className="admin__selecao detalhe-agendamento__motivo">
          Motivo (opcional, vai no aviso ao tutor)
          <textarea rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </label>
      </Dialogo>
    );
  }

  // A mesma marca do cartão, com o significado escrito (a legenda da agenda usa a mesma lista).
  const marca = (classe: string) => {
    const m = MARCAS_DA_AGENDA.find((x) => x.classe === classe);
    return m ? (
      <span className="detalhe-agendamento__marca">
        <span className={`agenda__marca agenda__marca--${m.classe}`} aria-hidden="true">
          <Icone nome={m.icone} tamanho={13} />
        </span>
        <span>
          <strong>{m.texto}.</strong> {m.explicacao}
        </span>
      </span>
    ) : null;
  };
  const classeSituacao =
    a.status === 'AGENDADO'
      ? a.remarcadoDe
        ? 'aguardando'
        : a.confirmadoEm
          ? 'confirmado'
          : ''
      : (a.status ?? '').toLowerCase();

  const linhas: [string, ReactNode][] = [
    [
      'Quando',
      a.estadia
        ? `De ${formatoData.format(new Date(inicio))}, às ${hora(inicio)}, até ${formatoData.format(new Date(fim))}, às ${hora(fim)}${a.diarias ? ` (${a.diarias} ${a.diarias === 1 ? 'diária' : 'diárias'})` : ''}`
        : `${formatoData.format(new Date(inicio))}, das ${hora(inicio)} às ${hora(fim)}`,
    ],
    ['Pet', a.petNome ?? detalhe?.petNome ?? 'Pet'],
    ['Tutor', detalhe?.tutorNome ?? 'Cliente sem tutor no app'],
    // Estadia ocupa uma vaga, não a agenda da equipe: o profissional só aparece se houver.
    ...(a.estadia && !(a.profissionalNome ?? detalhe?.profissionalNome)
      ? []
      : ([
          [
            (a.profissionaisExtras?.length ?? 0) > 0 ? 'Profissionais' : 'Profissional',
            [
              a.profissionalNome ?? detalhe?.profissionalNome ?? 'Sem profissional definido',
              // Os nomes dos a mais vêm primeiro em outrosNomes, na ordem dos ids.
              ...(a.outrosNomes ?? []).slice(0, a.profissionaisExtras?.length ?? 0),
            ].join(', '),
          ],
        ] as [string, ReactNode][])),
    [a.estadia ? 'Vaga' : 'Sala ou equipamento', a.recursoNome ?? 'Nenhum'],
    ...((detalhe?.recursosExtras ?? []).length > 0
      ? ([['Também ocupa', (detalhe?.recursosExtras ?? []).join(', ')]] as [string, ReactNode][])
      : []),
    ['Situação', marca(classeSituacao) ?? SITUACAO[a.status ?? ''] ?? a.status ?? ''],
  ];
  if (a.status === 'AGENDADO' && a.remarcadoDe) {
    linhas.push([
      'Remarcação',
      `Esperando o tutor aceitar no app (era ${formatoData.format(new Date(a.remarcadoDe))}, às ${hora(a.remarcadoDe)})`,
    ]);
  } else if (a.status === 'AGENDADO') {
    linhas.push(['Presença', a.confirmadoEm ? 'Confirmada pelo tutor no lembrete do app' : 'Ainda não confirmada pelo tutor']);
  }
  if (detalhe && detalhe.alergias.length > 0) linhas.push(['Alergias', detalhe.alergias.join(', ')]);
  const visita = detalhe?.visita ?? [];
  if (visita.length > 1) {
    linhas.push([
      'Mesma visita',
      <ol key="visita" className="detalhe__visita">
        {visita.map((v) => (
          <li key={v.id} aria-current={v.id === a.id ? 'true' : undefined}>
            {v.dataHoraInicio ? hora(v.dataHoraInicio) : ''} {v.servico}
            {v.profissional ? ` · ${v.profissional}` : ''}
            {v.status === 'CANCELADO' ? ' (cancelado)' : ''}
          </li>
        ))}
      </ol>,
    ]);
  }
  if (typeof a.precoContratado === 'number') {
    linhas.push([
      'Preço contratado',
      a.pacoteId
        ? 'Pelo pacote de diárias'
        : detalhe?.plano
          ? `Pelo plano ${detalhe.plano}`
          : a.precoContratado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    ]);
  }

  return (
    <Dialogo
      aberto
      titulo={titulo}
      aoFechar={fechar}
      acoes={
        <>
          {podeMudar && (
            <>
              <Botao variante="texto" onClick={() => setModo('cancelar')}>
                Cancelar agendamento
              </Botao>
              <Botao variante="secundaria" onClick={abrirRemarcar}>
                Remarcar
              </Botao>
            </>
          )}
          <Botao onClick={fechar}>Fechar</Botao>
        </>
      }
    >
      <dl className="detalhe-agendamento">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt>{rotulo}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      <ContaEEstadia
        agendamento={a}
        podeRegistrarPagamento={podeRegistrarPagamento}
        podeAtender={podeAtender}
        pagamentoAntecipado={pagamentoAntecipado}
        agora={agora}
        aoMudar={(aviso) => {
          fechar();
          aoMudar(aviso);
        }}
      />
    </Dialogo>
  );
}
