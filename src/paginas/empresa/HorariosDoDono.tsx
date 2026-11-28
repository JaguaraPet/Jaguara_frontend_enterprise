import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Cartao, Dialogo } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import '../admin/admin.css';
import './horarios.css';

type Horario = components['schemas']['HorarioAtuacao'];
type Dia = Horario['diaSemana'];

const DIAS: { valor: Dia; rotulo: string }[] = [
  { valor: 'SEGUNDA', rotulo: 'Segunda' },
  { valor: 'TERCA', rotulo: 'Terça' },
  { valor: 'QUARTA', rotulo: 'Quarta' },
  { valor: 'QUINTA', rotulo: 'Quinta' },
  { valor: 'SEXTA', rotulo: 'Sexta' },
  { valor: 'SABADO', rotulo: 'Sábado' },
  { valor: 'DOMINGO', rotulo: 'Domingo' },
];

const rotuloDia = (dia: Dia) => DIAS.find((d) => d.valor === dia)?.rotulo ?? dia;

/** Dono do horário: "f:<id>" para profissional, "r:<id>" para recurso. */
const donoDo = (h: Horario) => (h.funcionarioId ? `f:${h.funcionarioId}` : `r:${h.recursoId}`);

interface Props {
  empresaId: string;
  dono: string;
  podeEditar: boolean;
  /** Título do cartão de novo horário; muda na tela da sala ou equipamento. */
  tituloNovo?: string;
}

/** "Nenhum agendamento futuro" ou "3 agendamentos futuros caem neste horário". */
function textoDoImpacto(quantidade: number | null): string {
  if (quantidade === null) return 'Conferindo os agendamentos deste horário…';
  if (quantidade === 0) return 'Nenhum agendamento futuro cai neste horário.';
  const plural = quantidade === 1 ? '1 agendamento futuro cai' : `${quantidade} agendamentos futuros caem`;
  return `${plural} neste horário. Eles continuam marcados; só os próximos pedidos seguem o horário novo.`;
}

/**
 * Semana de horários de um profissional ou recurso (UC-24, RN29): o formulário de novo horário,
 * os horários de cada dia e, para cada um, alterar (FA8) e remover com confirmação, avisando
 * quantos agendamentos futuros caem nele (FA9). Usado na tela Horários e na da sala ou equipamento.
 */
export function HorariosDoDono({ empresaId, dono, podeEditar, tituloNovo = 'Novo horário' }: Props) {
  const [horarios, setHorarios] = useState<Horario[] | null>(null);
  const [dia, setDia] = useState<Dia>('SEGUNDA');
  const [inicio, setInicio] = useState('08:00');
  const [fim, setFim] = useState('18:00');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [versao, setVersao] = useState(0);
  const [acao, setAcao] = useState<{ tipo: 'alterar' | 'remover'; horario: Horario } | null>(null);
  const [edicao, setEdicao] = useState({ dia: 'SEGUNDA' as Dia, inicio: '', fim: '' });
  const [impacto, setImpacto] = useState<number | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api.GET('/empresas/{empresaId}/horarios-atuacao', { params: { path: { empresaId } } }).then(({ data }) => {
      if (ativo) setHorarios(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, versao]);

  const horarioDaAcao = acao?.horario.id;
  useEffect(() => {
    if (!horarioDaAcao) return;
    let ativo = true;
    void api
      .GET('/horarios-atuacao/{horarioId}/agendamentos', { params: { path: { horarioId: horarioDaAcao } } })
      .then(({ data }) => {
        if (ativo) setImpacto(data?.agendamentosFuturos ?? 0);
      });
    return () => {
      ativo = false;
    };
  }, [horarioDaAcao]);

  async function adicionar(evento: FormEvent) {
    evento.preventDefault();
    const [tipo, id] = dono.split(':');
    setSalvando(true);
    const { error } = await api.POST('/empresas/{empresaId}/horarios-atuacao', {
      params: { path: { empresaId } },
      body: {
        diaSemana: dia,
        horaInicio: inicio,
        horaFim: fim,
        ...(tipo === 'f' ? { funcionarioId: id } : { recursoId: id }),
      } as components['schemas']['HorarioAtuacaoEntrada'],
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Horário não salvo', mensagem: mensagemDoErro(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: 'Horário salvo' });
    setVersao((v) => v + 1);
  }

  function abrir(tipo: 'alterar' | 'remover', h: Horario) {
    setAcao({ tipo, horario: h });
    setEdicao({ dia: h.diaSemana, inicio: h.horaInicio, fim: h.horaFim });
    setImpacto(null);
    setErroAcao(null);
  }

  function fechar() {
    setAcao(null);
    setErroAcao(null);
  }

  async function salvarAlteracao(evento: FormEvent) {
    evento.preventDefault();
    if (!acao) return;
    setSalvando(true);
    const { error } = await api.PATCH('/horarios-atuacao/{horarioId}', {
      params: { path: { horarioId: acao.horario.id! } },
      body: { diaSemana: edicao.dia, horaInicio: edicao.inicio, horaFim: edicao.fim },
    });
    setSalvando(false);
    if (error) {
      setErroAcao(mensagemDoErro(error));
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `Horário alterado para ${rotuloDia(edicao.dia)}, ${edicao.inicio} às ${edicao.fim}` });
    fechar();
    setVersao((v) => v + 1);
  }

  async function remover() {
    if (!acao) return;
    setSalvando(true);
    const { error } = await api.DELETE('/horarios-atuacao/{horarioId}', { params: { path: { horarioId: acao.horario.id! } } });
    setSalvando(false);
    if (error) {
      setErroAcao(mensagemDoErro(error));
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: 'Horário removido' });
    fechar();
    setVersao((v) => v + 1);
  }

  const doDono = (horarios ?? []).filter((h) => donoDo(h) === dono);
  const descricao = acao ? `${rotuloDia(acao.horario.diaSemana)}, ${acao.horario.horaInicio} às ${acao.horario.horaFim}` : '';

  return (
    <>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      {podeEditar && (
        <Cartao titulo={tituloNovo} subtitulo="Horários do mesmo profissional ou recurso não podem se sobrepor.">
          <form className="horarios__formulario" onSubmit={adicionar} aria-label="Novo horário">
            <label className="admin__selecao">
              Dia
              <select value={dia} onChange={(e) => setDia(e.target.value as Dia)}>
                {DIAS.map((d) => (
                  <option key={d.valor} value={d.valor}>
                    {d.rotulo}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin__selecao">
              Início
              <input type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} required />
            </label>
            <label className="admin__selecao">
              Fim
              <input type="time" value={fim} onChange={(e) => setFim(e.target.value)} required />
            </label>
            <Botao type="submit" carregando={salvando}>
              Adicionar
            </Botao>
          </form>
        </Cartao>
      )}

      {horarios === null ? (
        <p role="status">Carregando…</p>
      ) : (
        <ul className="horarios__semana preenche preenche--rola" aria-label="Horários da semana">
          {DIAS.map((d) => {
            const doDia = doDono
              .filter((h) => h.diaSemana === d.valor)
              .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
            return (
              <li key={d.valor}>
                <strong>{d.rotulo}</strong>
                {doDia.length === 0 ? (
                  <span className="horarios__vazio">Sem atendimento</span>
                ) : (
                  <ul>
                    {doDia.map((h) => (
                      <li key={h.id}>
                        {h.horaInicio} às {h.horaFim}
                        {podeEditar && (
                          <>
                            <Botao
                              variante="texto"
                              onClick={() => abrir('alterar', h)}
                              aria-label={`Alterar ${d.rotulo} ${h.horaInicio} às ${h.horaFim}`}
                            >
                              Alterar
                            </Botao>
                            <Botao
                              variante="texto"
                              onClick={() => abrir('remover', h)}
                              aria-label={`Remover ${d.rotulo} ${h.horaInicio} às ${h.horaFim}`}
                            >
                              Remover
                            </Botao>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialogo
        aberto={acao?.tipo === 'remover'}
        titulo={`Remover ${descricao}?`}
        aoFechar={fechar}
        acoes={
          <>
            <Botao variante="texto" onClick={fechar}>
              Cancelar
            </Botao>
            <Botao variante="perigo" carregando={salvando} onClick={() => void remover()}>
              Remover
            </Botao>
          </>
        }
      >
        {erroAcao && <Alerta tipo="erro" titulo="Horário não removido" mensagem={erroAcao} />}
        <p role="status">{textoDoImpacto(impacto)}</p>
      </Dialogo>

      <Dialogo
        aberto={acao?.tipo === 'alterar'}
        titulo={`Alterar ${descricao}`}
        aoFechar={fechar}
        acoes={
          <>
            <Botao variante="texto" onClick={fechar}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-horario" carregando={salvando}>
              Salvar
            </Botao>
          </>
        }
      >
        {erroAcao && <Alerta tipo="erro" titulo="Horário não alterado" mensagem={erroAcao} />}
        <form id="form-horario" className="horarios__formulario" onSubmit={(e) => void salvarAlteracao(e)} aria-label="Alterar horário">
          <label className="admin__selecao">
            Dia
            <select value={edicao.dia} onChange={(e) => setEdicao({ ...edicao, dia: e.target.value as Dia })}>
              {DIAS.map((d) => (
                <option key={d.valor} value={d.valor}>
                  {d.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="admin__selecao">
            Início
            <input type="time" value={edicao.inicio} onChange={(e) => setEdicao({ ...edicao, inicio: e.target.value })} required />
          </label>
          <label className="admin__selecao">
            Fim
            <input type="time" value={edicao.fim} onChange={(e) => setEdicao({ ...edicao, fim: e.target.value })} required />
          </label>
        </form>
        <p role="status">{textoDoImpacto(impacto)}</p>
      </Dialogo>
    </>
  );
}
