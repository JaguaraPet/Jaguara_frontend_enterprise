import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Cartao } from '../../componentes';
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

/** Dono do horário: "f:<id>" para profissional, "r:<id>" para recurso. */
const donoDo = (h: Horario) => (h.funcionarioId ? `f:${h.funcionarioId}` : `r:${h.recursoId}`);

interface Props {
  empresaId: string;
  dono: string;
  podeEditar: boolean;
  /** Título do cartão de novo horário; muda na tela da sala ou equipamento. */
  tituloNovo?: string;
}

/**
 * Semana de horários de um profissional ou recurso (UC-24, RN29): o formulário de novo horário e
 * os horários de cada dia. Usado na tela Horários e na tela da sala ou equipamento.
 */
export function HorariosDoDono({ empresaId, dono, podeEditar, tituloNovo = 'Novo horário' }: Props) {
  const [horarios, setHorarios] = useState<Horario[] | null>(null);
  const [dia, setDia] = useState<Dia>('SEGUNDA');
  const [inicio, setInicio] = useState('08:00');
  const [fim, setFim] = useState('18:00');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [versao, setVersao] = useState(0);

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

  async function remover(h: Horario) {
    await api.DELETE('/horarios-atuacao/{horarioId}', { params: { path: { horarioId: h.id! } } });
    setVersao((v) => v + 1);
  }

  const doDono = (horarios ?? []).filter((h) => donoDo(h) === dono);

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
                          <Botao
                            variante="texto"
                            onClick={() => void remover(h)}
                            aria-label={`Remover ${d.rotulo} ${h.horaInicio} às ${h.horaFim}`}
                          >
                            Remover
                          </Botao>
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
    </>
  );
}
