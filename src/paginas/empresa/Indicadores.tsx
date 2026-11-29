import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api/cliente';
import type { paths } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { useUsuario } from '../../sessao/useUsuario';
import './indicadores.css';
import { AbasDoGrupo } from './AbasDoGrupo';

type Resposta = paths['/empresas/{empresaId}/indicadores']['get']['responses']['200']['content']['application/json'];
type Indicador = 'atendimentos' | 'faturamento' | 'taxaAceite' | 'servicos' | 'porDia';

const INDICADORES: { valor: Indicador; rotulo: string }[] = [
  { valor: 'atendimentos', rotulo: 'Atendimentos realizados' },
  { valor: 'faturamento', rotulo: 'Faturamento' },
  { valor: 'taxaAceite', rotulo: 'Taxa de aceite' },
  { valor: 'servicos', rotulo: 'Serviços mais pedidos' },
  { valor: 'porDia', rotulo: 'Atendimentos por dia' },
];

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const diaMes = (iso: string) => iso.slice(8, 10) + '/' + iso.slice(5, 7);

/** Primeiro e último dia do mês da data, em AAAA-MM-DD. */
function mesDe(hoje: Date): { de: string; ate: string } {
  const a = hoje.getFullYear();
  const m = hoje.getMonth();
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  const ultimo = new Date(a, m + 1, 0).getDate();
  return { de: `${a}-${doisDigitos(m + 1)}-01`, ate: `${a}-${doisDigitos(m + 1)}-${doisDigitos(ultimo)}` };
}

/** Indicadores de BI da empresa (UC-17, RN21): a empresa escolhe o que ver no período. */
export function Indicadores({ hoje: hojeTeste }: { hoje?: Date }) {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  // O faturamento só aparece para quem lê o financeiro (o Proprietário decide nos perfis).
  const opcoes = INDICADORES.filter((i) => i.valor !== 'faturamento' || usuario?.permissoes.includes('financeiro:ler'));
  const [inicial] = useState(() => mesDe(hojeTeste ?? new Date()));
  const [de, setDe] = useState(inicial.de);
  const [ate, setAte] = useState(inicial.ate);
  const [periodo, setPeriodo] = useState(inicial);
  const [escolhidos, setEscolhidos] = useState<Indicador[]>(INDICADORES.map((i) => i.valor));
  const [dados, setDados] = useState<Resposta | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api
      .GET('/empresas/{empresaId}/indicadores', {
        params: { path: { empresaId }, query: periodo },
      })
      .then(({ data, error }) => {
        if (!ativo) return;
        setErro(error ? mensagemDoErro(error) : null);
        setDados(data ?? null);
      });
    return () => {
      ativo = false;
    };
  }, [empresaId, periodo]);

  function aplicar(evento: FormEvent) {
    evento.preventDefault();
    setDados(null);
    setPeriodo({ de, ate });
  }

  function alternar(indicador: Indicador) {
    setEscolhidos((atuais) =>
      atuais.includes(indicador) ? atuais.filter((i) => i !== indicador) : [...atuais, indicador],
    );
  }

  const ve = (i: Indicador) => escolhidos.includes(i);
  const maiorServico = Math.max(1, ...(dados?.servicosMaisSolicitados.map((s) => s.quantidade) ?? []));

  return (
    <div className="pagina">
      <div className="pagina__cabecalho pagina__cabecalho--grupo">
        <h1>Indicadores</h1>
        {/* PDF pela impressão do navegador: a folha sai só com os números e gráficos (sem menu). */}
        <Botao variante="secundaria" icone="download" className="nao-imprimir" onClick={() => window.print()}>
          Baixar PDF
        </Botao>
      </div>
      <div className="nao-imprimir">
        <AbasDoGrupo grupo="indicadores" />
      </div>
      <p className="so-impressao">
        Período: {de ? new Date(`${de}T12:00:00`).toLocaleDateString('pt-BR') : ''} a{' '}
        {ate ? new Date(`${ate}T12:00:00`).toLocaleDateString('pt-BR') : ''}
      </p>

      <form className="indicadores__filtros nao-imprimir" onSubmit={aplicar} aria-label="Período dos indicadores">
        <Campo rotulo="De" type="date" value={de} onChange={(e) => setDe(e.target.value)} required />
        <Campo rotulo="Até" type="date" value={ate} onChange={(e) => setAte(e.target.value)} required />
        <Botao type="submit" variante="secundaria">
          Atualizar
        </Botao>
      </form>

      {/* A escolha fica fechada num botão: aberta o tempo todo, ocupava o espaço dos números. */}
      <details className="indicadores__escolha nao-imprimir">
        <summary>
          Indicadores exibidos ({opcoes.filter((i) => ve(i.valor)).length} de {opcoes.length})
        </summary>
        <fieldset>
          <legend className="visualmente-oculto">Indicadores exibidos</legend>
          {opcoes.map((i) => (
            <label key={i.valor}>
              <input type="checkbox" checked={ve(i.valor)} onChange={() => alternar(i.valor)} />
              {i.rotulo}
            </label>
          ))}
        </fieldset>
      </details>

      {erro && <Alerta tipo="erro" titulo="Indicadores indisponíveis" mensagem={erro} />}
      {!erro && !dados && <p role="status">Carregando…</p>}

      {dados && (
        <>
          <div className="indicadores__numeros">
            {ve('atendimentos') && (
              <div className="indicadores__numero">
                <span>Atendimentos realizados</span>
                <strong>{dados.atendimentos}</strong>
              </div>
            )}
            {ve('faturamento') && dados.faturamento !== undefined && (
              <div className="indicadores__numero">
                <span>Faturamento</span>
                <strong>{reais(dados.faturamento)}</strong>
              </div>
            )}
            {ve('taxaAceite') && (
              <div className="indicadores__numero">
                <span>Taxa de aceite</span>
                <strong>{dados.taxaAceite.toLocaleString('pt-BR')}%</strong>
                <small>
                  Dos pedidos já respondidos · {dados.solicitacoes} {dados.solicitacoes === 1 ? 'pedido' : 'pedidos'} no período
                </small>
              </div>
            )}
          </div>

          <div className="indicadores__graficos">
            {ve('servicos') && (
              <Cartao titulo="Serviços mais pedidos" subtitulo="Pedidos de agendamento feitos pelos tutores no app, no período">
                {dados.servicosMaisSolicitados.length === 0 ? (
                  <p>Nenhum pedido pelo app no período.</p>
                ) : (
                  <ul className="indicadores__barras">
                    {dados.servicosMaisSolicitados.map((s) => (
                      <li key={s.servico}>
                        <span className="indicadores__rotulo">{s.servico}</span>
                        <span className="indicadores__trilho" aria-hidden="true">
                          <span style={{ width: `${(s.quantidade / maiorServico) * 100}%` }} />
                        </span>
                        <span className="indicadores__valor">{s.quantidade}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Cartao>
            )}

            {ve('porDia') && <GraficoPorDia dias={dados.atendimentosPorDia} />}
          </div>
        </>
      )}
    </div>
  );
}

const DIA_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const diaSemana = (iso: string) => DIA_SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()];
const atendimentosTexto = (n: number) => `${n} ${n === 1 ? 'atendimento' : 'atendimentos'}`;

/** Topo do eixo arredondado para cima, com marcas inteiras (0, metade e topo). */
function topoDoEixo(maior: number): number {
  if (maior <= 4) return 4;
  const passo = maior <= 10 ? 2 : maior <= 50 ? 10 : 50;
  return Math.ceil(maior / passo) * passo;
}

/**
 * Atendimentos por dia: colunas numa cor só, com o eixo de quantidade, as datas embaixo e o
 * detalhe do dia ao passar o mouse. A tabela escondida repete os números para o leitor de tela.
 */
function GraficoPorDia({ dias }: { dias: { data: string; quantidade: number }[] }) {
  const [focado, setFocado] = useState<number | null>(null);
  const total = dias.reduce((t, d) => t + d.quantidade, 0);
  const maior = Math.max(0, ...dias.map((d) => d.quantidade));
  const pico = dias.find((d) => d.quantidade === maior);
  const topo = topoDoEixo(maior);
  const marcas = [topo, topo / 2, 0];
  // Datas embaixo: a primeira, a última e mais algumas espaçadas, sem amontoar.
  const intervalo = Math.max(1, Math.ceil(dias.length / 7));
  const mostraData = (i: number) => i === 0 || i === dias.length - 1 || (i % intervalo === 0 && dias.length - 1 - i >= intervalo / 2);
  const dia = focado === null ? null : dias[focado];

  return (
    <Cartao
      titulo="Atendimentos por dia"
      subtitulo={
        total === 0
          ? 'Nenhum atendimento realizado no período'
          : `${atendimentosTexto(total)} no período · mais movimentado: ${diaSemana(pico!.data)}, ${diaMes(pico!.data)}, com ${maior}`
      }
    >
      {total === 0 ? (
        // Sem atendimento no período, o eixo de 0 a 4 sem barra confundia: fica só o aviso.
        <p className="grafico__vazio">Os atendimentos realizados aparecem aqui, dia a dia.</p>
      ) : (
      <div className="grafico" aria-hidden="true" onMouseLeave={() => setFocado(null)}>
        <div className="grafico__eixo">
          {marcas.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
        <div className="grafico__area">
          {marcas.map((m) => (
            <span key={m} className="grafico__grade" style={{ bottom: `${(m / topo) * 100}%` }} />
          ))}
          <div className="grafico__colunas">
            {dias.map((d, i) => (
              <span key={d.data} className={`grafico__coluna${focado === i ? ' grafico__coluna--focada' : ''}`} onMouseEnter={() => setFocado(i)}>
                {d.quantidade > 0 && <span className="grafico__barra" style={{ height: `${(d.quantidade / topo) * 100}%` }} />}
              </span>
            ))}
          </div>
          {dia && focado !== null && (
            <div
              className="grafico__dica"
              style={{ left: `${((focado + 0.5) / dias.length) * 100}%` }}
            >
              <span>
                {diaSemana(dia.data)}, {diaMes(dia.data)}
              </span>
              <strong>{atendimentosTexto(dia.quantidade)}</strong>
            </div>
          )}
        </div>
        <div className="grafico__datas">
          {dias.map((d, i) => (
            <span key={d.data}>{mostraData(i) ? diaMes(d.data) : ''}</span>
          ))}
        </div>
      </div>
      )}
      <div className="visualmente-oculto">
        <table>
          <caption>Atendimentos por dia</caption>
          <tbody>
            {dias.map((d) => (
              <tr key={d.data}>
                <th scope="row">{diaMes(d.data)}</th>
                <td>{d.quantidade}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Cartao>
  );
}
