import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Dialogo, Icone } from '../../componentes';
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

/** Dia seguinte na semana (domingo vira segunda). */
const diaSeguinte = (dia: Dia) => DIAS[(DIAS.findIndex((d) => d.valor === dia) + 1) % DIAS.length].valor;

/** Plantão (UC-24 FA7): o fim antes do início, ou igual a ele, termina no dia seguinte. */
const ehPlantao = (inicio: string, fim: string) => !!inicio && !!fim && fim <= inicio;

/** "Segunda, 08:00 às 12:00" ou, no plantão, "Segunda, 22:00 às 08:00 de terça". */
function descrever(dia: Dia, inicio: string, fim: string): string {
  const base = `${rotuloDia(dia)}, ${inicio} às ${fim}`;
  return ehPlantao(inicio, fim) ? `${base} de ${rotuloDia(diaSeguinte(dia)).toLowerCase()}` : base;
}

/** Aviso no formulário quando o horário vira a noite, para não parecer erro de digitação. */
function AvisoPlantao({ dia, inicio, fim }: { dia: Dia; inicio: string; fim: string }) {
  if (!ehPlantao(inicio, fim)) return null;
  const seguinte = diaSeguinte(dia);
  const artigo = seguinte === 'SABADO' || seguinte === 'DOMINGO' ? 'no' : 'na';
  const quando = `${artigo} ${rotuloDia(seguinte).toLowerCase()} às ${fim}`;
  return (
    <p className="horarios__aviso-plantao" role="status">
      <Icone nome="weather-night" tamanho={18} />
      {inicio === fim ? `Plantão de 24 horas: termina ${quando}.` : `Plantão: termina ${quando}.`}
    </p>
  );
}

/** Dono do horário: "f:<id>" para profissional, "r:<id>" para recurso. */
const donoDo = (h: Horario) => (h.funcionarioId ? `f:${h.funcionarioId}` : `r:${h.recursoId}`);

interface Props {
  empresaId: string;
  dono: string;
  podeEditar: boolean;
  /** Título do botão e do modal de novo horário; muda na tela da sala ou equipamento. */
  tituloNovo?: string;
  /** Fica na mesma linha do botão de novo horário (na tela Horários, a escolha do profissional). */
  filtro?: ReactNode;
}

/** "Nenhum agendamento futuro" ou "3 agendamentos futuros caem neste horário". */
function textoDoImpacto(quantidade: number | null): string {
  if (quantidade === null) return 'Conferindo os agendamentos deste horário…';
  if (quantidade === 0) return 'Nenhum agendamento futuro cai neste horário.';
  const plural = quantidade === 1 ? '1 agendamento futuro cai' : `${quantidade} agendamentos futuros caem`;
  return `${plural} neste horário. Eles continuam marcados; só os próximos pedidos seguem o horário novo.`;
}

/**
 * Semana de horários de um profissional ou recurso (UC-24, RN29): o botão de novo horário (abre um modal),
 * os horários de cada dia e, para cada um, alterar (FA8) e remover com confirmação, avisando
 * quantos agendamentos futuros caem nele (FA9). Usado na tela Horários e na da sala ou equipamento.
 */
export function HorariosDoDono({ empresaId, dono, podeEditar, tituloNovo = 'Novo horário', filtro }: Props) {
  const [horarios, setHorarios] = useState<Horario[] | null>(null);
  const [dia, setDia] = useState<Dia>('SEGUNDA');
  const [inicio, setInicio] = useState('08:00');
  const [fim, setFim] = useState('18:00');
  const [salvando, setSalvando] = useState(false);
  const [novoAberto, setNovoAberto] = useState(false);
  const [erroNovo, setErroNovo] = useState<string | null>(null);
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
      setErroNovo(mensagemDoErro(error));
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `Horário salvo: ${descrever(dia, inicio, fim)}` });
    setNovoAberto(false);
    setVersao((v) => v + 1);
  }

  function abrir(tipo: 'alterar' | 'remover', h: Horario) {
    setAcao({ tipo, horario: h });
    setEdicao({ dia: h.diaSemana, inicio: h.horaInicio, fim: h.horaFim });
    setImpacto(null);
    setErroAcao(null);
  }

  function abrirNovo() {
    setErroNovo(null);
    setNovoAberto(true);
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
    setAviso({ tipo: 'sucesso', titulo: `Horário alterado para ${descrever(edicao.dia, edicao.inicio, edicao.fim)}` });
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
  const descricao = acao ? descrever(acao.horario.diaSemana, acao.horario.horaInicio, acao.horario.horaFim) : '';

  return (
    <>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      {(filtro || podeEditar) && (
        <div className="horarios__barra">
          {filtro}
          {podeEditar && (
            <Botao className="horarios__novo" onClick={abrirNovo}>
              <Icone nome="plus" tamanho={18} />
              {tituloNovo}
            </Botao>
          )}
        </div>
      )}

      {horarios === null ? (
        <p role="status">Carregando…</p>
      ) : (
        <ul className="horarios__semana preenche preenche--rola" aria-label="Horários da semana">
          {DIAS.map((d) => {
            const doDia = doDono
              .filter((h) => h.diaSemana === d.valor)
              .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
            // Plantões do dia anterior que continuam na madrugada deste dia.
            const continuacoes = doDono.filter(
              (h) => diaSeguinte(h.diaSemana) === d.valor && ehPlantao(h.horaInicio, h.horaFim),
            );
            return (
              <li key={d.valor}>
                <strong>{d.rotulo}</strong>
                {doDia.length + continuacoes.length === 0 ? (
                  <span className="horarios__vazio">Sem atendimento</span>
                ) : (
                  <ul>
                    {continuacoes.map((h) => (
                      <li
                        key={`${h.id}-continua`}
                        className="horarios__continua"
                        title={`Continuação do plantão de ${rotuloDia(h.diaSemana).toLowerCase()}`}
                      >
                        <span className="horarios__icone">
                          <Icone nome="weather-night" tamanho={16} />
                        </span>
                        <span className="horarios__hora">até {h.horaFim}</span>
                        <span className="horarios__origem">plantão de {rotuloDia(h.diaSemana).toLowerCase()}</span>
                      </li>
                    ))}
                    {doDia.map((h) => {
                      const plantao = ehPlantao(h.horaInicio, h.horaFim);
                      const nome = descrever(d.valor, h.horaInicio, h.horaFim);
                      return (
                        <li key={h.id} className={plantao ? 'horarios__plantao' : undefined}>
                          <span className="horarios__icone">{plantao && <Icone nome="weather-night" tamanho={16} />}</span>
                          <span className="horarios__hora">
                            {h.horaInicio} às {h.horaFim}
                          </span>
                          <span className="horarios__marca">
                            {plantao && (
                              <span className="horarios__etiqueta">
                                {h.horaInicio === h.horaFim ? 'Plantão 24h' : 'Plantão'}
                              </span>
                            )}
                          </span>
                          {podeEditar && (
                            <span className="horarios__acoes">
                              <Botao variante="texto" className="botao--compacto" onClick={() => abrir('alterar', h)} aria-label={`Alterar ${nome}`}>
                                <Icone nome="pencil-outline" tamanho={16} />
                                Alterar
                              </Botao>
                              <Botao
                                variante="perigo-suave"
                                className="botao--compacto"
                                onClick={() => abrir('remover', h)}
                                aria-label={`Remover ${nome}`}
                              >
                                <Icone nome="delete-outline" tamanho={16} />
                                Remover
                              </Botao>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialogo
        aberto={novoAberto}
        titulo={tituloNovo}
        aoFechar={() => setNovoAberto(false)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setNovoAberto(false)}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-novo-horario" carregando={salvando}>
              Adicionar
            </Botao>
          </>
        }
      >
        {erroNovo && <Alerta tipo="erro" titulo="Horário não salvo" mensagem={erroNovo} />}
        <form id="form-novo-horario" className="horarios__formulario" onSubmit={(e) => void adicionar(e)} aria-label="Novo horário">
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
        </form>
        <AvisoPlantao dia={dia} inicio={inicio} fim={fim} />
        <p className="horarios__nota">
          Horários do mesmo profissional ou recurso não podem se sobrepor. Para um plantão, coloque o fim antes do
          início: ele termina no dia seguinte.
        </p>
      </Dialogo>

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
        <AvisoPlantao dia={edicao.dia} inicio={edicao.inicio} fim={edicao.fim} />
        <p role="status">{textoDoImpacto(impacto)}</p>
      </Dialogo>
    </>
  );
}
