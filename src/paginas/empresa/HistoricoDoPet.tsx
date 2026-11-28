import { useEffect, useState } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Campo, Cartao, Icone } from '../../componentes';
import { Janela } from '../../componentes/Janela';
import { CurvaDePeso } from './DiaADiaDoPet';
import { dataBr } from './pets';

type Perfil = components['schemas']['PerfilPetEmpresa'];

/** Cada cartão das abas Saúde e Dia a dia que abre o próprio histórico. */
export type SecaoDoHistorico =
  | 'peso'
  | 'alimentacao'
  | 'rotinas'
  | 'sintomas'
  | 'cio'
  | 'vacinas'
  | 'exames'
  | 'medicamentos'
  | 'alergias';

const TITULO: Record<SecaoDoHistorico, string> = {
  peso: 'Histórico de peso',
  alimentacao: 'Histórico de alimentação',
  rotinas: 'Rotinas e passeios',
  sintomas: 'Sintomas anotados',
  cio: 'Histórico do cio',
  vacinas: 'Vacinas',
  exames: 'Exames',
  medicamentos: 'Medicamentos',
  alergias: 'Alergias e restrições',
};

/** As do dia a dia vêm do histórico completo (sem o corte de 7 e 90 dias do cartão). */
const DO_DIA_A_DIA: SecaoDoHistorico[] = ['peso', 'alimentacao', 'rotinas', 'sintomas', 'cio'];

const PERIODOS = [
  { dias: 30, rotulo: '30 dias' },
  { dias: 90, rotulo: '90 dias' },
  { dias: 365, rotulo: '1 ano' },
  { dias: 0, rotulo: 'Tudo' },
] as const;

const kg = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;
const diaHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const contem = (texto: string | undefined, busca: string) => !busca.trim() || semAcento(texto ?? '').includes(semAcento(busca.trim()));
const desde = (dias: number) => (dias ? new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10) : '');
const dentro = (dataOuInstante: string | undefined, dias: number) => !dias || (dataOuInstante ?? '').slice(0, 10) >= desde(dias);

function Chips<T extends string | number>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: readonly { valor: T; rotulo: string }[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  return (
    <div className="filtros__chips" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={String(o.valor)} type="button" className="filtros__chip" aria-pressed={valor === o.valor} onClick={() => aoMudar(o.valor)}>
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

const Periodo = ({ valor, aoMudar }: { valor: number; aoMudar: (d: number) => void }) => (
  <Chips rotulo="Período" opcoes={PERIODOS.map((p) => ({ valor: p.dias as number, rotulo: p.rotulo }))} valor={valor} aoMudar={aoMudar} />
);

function Tabela({ colunas, linhas, vazio }: { colunas: string[]; linhas: ReactNode[][]; vazio: string }) {
  if (linhas.length === 0) return <p className="historico__vazio">{vazio}</p>;
  return (
    <div className="historico__tabela">
      <table className="tabela-responsiva">
        <thead>
          <tr>
            {colunas.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i}>
              {l.map((celula, j) => (
                <td key={j} data-rotulo={colunas[j]}>
                  {celula}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Cartão que abre o histórico completo ao ser clicado (o cartão todo, menos os botões de dentro),
 * com um "Ver tudo" no canto para quem usa o teclado.
 */
export function CartaoComHistorico({
  titulo,
  subtitulo,
  aoAbrir,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  aoAbrir: () => void;
  children: ReactNode;
}) {
  const clicar = (e: MouseEvent<HTMLElement>) => {
    // Botões e links de dentro (Registrar, Alterar, a foto) fazem o que já faziam.
    if ((e.target as HTMLElement).closest('button, a, input, select, textarea, label')) return;
    aoAbrir();
  };
  return (
    <Cartao
      titulo={titulo}
      subtitulo={subtitulo}
      className="cartao--historico"
      onClick={clicar}
      acao={
        <button
          type="button"
          className="cartao__ver-tudo"
          onClick={aoAbrir}
          onKeyDown={(e: KeyboardEvent) => e.stopPropagation()}
          aria-label={`Ver o histórico completo: ${titulo}`}
        >
          <Icone nome="history" tamanho={16} />
          Ver tudo
        </button>
      }
    >
      {children}
    </Cartao>
  );
}

/** A janela com o histórico de um cartão, com filtros de período e de tipo e busca. */
export function HistoricoDoPet({
  secao,
  perfil,
  empresaId,
  petId,
  aoFechar,
}: {
  secao: SecaoDoHistorico | null;
  perfil: Perfil;
  empresaId: string;
  petId: string;
  aoFechar: () => void;
}) {
  const [completo, setCompleto] = useState<Perfil | null>(null);
  const [erro, setErro] = useState(false);
  const precisaCompleto = !!secao && DO_DIA_A_DIA.includes(secao);

  useEffect(() => {
    if (!precisaCompleto || completo) return;
    let ativo = true;
    void api
      .GET('/empresas/{empresaId}/pets/{petId}/perfil', {
        params: { path: { empresaId, petId }, query: { historico: 'completo' } },
      })
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error || !data) setErro(true);
        else setCompleto(data);
      });
    return () => {
      ativo = false;
    };
  }, [precisaCompleto, completo, empresaId, petId]);

  const dados = precisaCompleto ? completo : perfil;
  return (
    <Janela aberto={!!secao} aoFechar={aoFechar} titulo={secao ? `${TITULO[secao]} · ${perfil.nome}` : ''}>
      <div className="historico">
        {erro ? (
          <Alerta tipo="erro" titulo="Não foi possível carregar o histórico" />
        ) : !dados || !secao ? (
          <p role="status">Carregando o histórico…</p>
        ) : (
          <Conteudo secao={secao} perfil={dados} />
        )}
      </div>
    </Janela>
  );
}

function Conteudo({ secao, perfil }: { secao: SecaoDoHistorico; perfil: Perfil }) {
  const [hojeIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [periodo, setPeriodo] = useState<number>(secao === 'alimentacao' ? 30 : 0);
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState('');

  if (secao === 'peso') {
    const todos = perfil.pesos ?? [];
    const lista = todos.filter((p) => dentro(p.data, periodo) && (!tipo || p.origem === tipo));
    return (
      <>
        <div className="filtros">
          <Periodo valor={periodo} aoMudar={setPeriodo} />
          <Chips
            rotulo="Quem pesou"
            opcoes={[
              { valor: '', rotulo: 'Todos' },
              { valor: 'FAMILIA', rotulo: 'Família' },
              { valor: 'EMPRESA', rotulo: 'Clínica' },
            ]}
            valor={tipo}
            aoMudar={setTipo}
          />
        </div>
        {lista.length > 0 && <CurvaDePeso pesos={lista} />}
        <Tabela
          colunas={['Dia', 'Peso', 'Diferença', 'Quem pesou']}
          vazio="Nenhuma pesagem neste filtro."
          linhas={[...lista].reverse().map((p, i, invertida) => {
            const antes = invertida[i + 1];
            const dif = antes ? p.pesoKg - antes.pesoKg : null;
            return [
              dataBr(p.data),
              kg(p.pesoKg),
              dif === null ? '—' : `${dif > 0 ? '+' : ''}${dif.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`,
              p.origem === 'EMPRESA' ? `Clínica${p.quem ? ` (${p.quem})` : ''}` : 'Família',
            ];
          })}
        />
      </>
    );
  }

  if (secao === 'alimentacao') {
    const plano = perfil.alimentacao?.plano;
    const lista = (perfil.alimentacao?.refeicoes ?? []).filter((r) => dentro(r.dataHora, periodo) && contem(r.alimento, busca));
    const dias = new Set(lista.map((r) => r.dataHora.slice(0, 10))).size;
    const total = lista.reduce((s, r) => s + r.quantidadeGramas, 0);
    return (
      <>
        {plano && (
          <p className="historico__resumo">
            Plano: {plano.alimento} · meta de {plano.metaDiariaGramas} g por dia em {plano.refeicoesPorDia} refeições
            {plano.limiteDiarioGramas ? ` · limite ${plano.limiteDiarioGramas} g` : ''}.
          </p>
        )}
        <div className="filtros">
          <Periodo valor={periodo} aoMudar={setPeriodo} />
          <Campo rotulo="Buscar alimento" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        {lista.length > 0 && (
          <p className="historico__resumo">
            {lista.length} {lista.length === 1 ? 'refeição' : 'refeições'} em {dias} {dias === 1 ? 'dia' : 'dias'} · média de{' '}
            {Math.round(total / Math.max(1, dias))} g por dia.
          </p>
        )}
        <Tabela
          colunas={['Dia e hora', 'Alimento', 'Quantidade']}
          vazio="Nenhuma refeição neste filtro."
          linhas={lista.map((r) => [diaHora(r.dataHora), r.alimento, `${r.quantidadeGramas} g`])}
        />
      </>
    );
  }

  if (secao === 'rotinas') {
    const passeios = (perfil.passeios ?? []).filter((p) => dentro(p.inicio, periodo));
    const metros = passeios.reduce((s, p) => s + p.distanciaMetros, 0);
    const segundos = passeios.reduce((s, p) => s + p.duracaoSegundos, 0);
    return (
      <>
        <h3 className="historico__subtitulo">Rotinas ativas</h3>
        <Tabela
          colunas={['Rotina', 'Quando']}
          vazio="Nenhuma rotina ativa."
          linhas={(perfil.rotinas ?? []).filter((r) => contem(r.titulo, busca)).map((r) => [r.titulo, r.regra])}
        />
        <h3 className="historico__subtitulo">Passeios</h3>
        <div className="filtros">
          <Periodo valor={periodo} aoMudar={setPeriodo} />
        </div>
        {passeios.length > 0 && (
          <p className="historico__resumo">
            {passeios.length} {passeios.length === 1 ? 'passeio' : 'passeios'} ·{' '}
            {(metros / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km · {Math.round(segundos / 60)} min no total. O trajeto
            fica só com a família.
          </p>
        )}
        <Tabela
          colunas={['Dia e hora', 'Tempo', 'Distância']}
          vazio="Nenhum passeio gravado neste período."
          linhas={passeios.map((p) => [
            diaHora(p.inicio),
            `${Math.round(p.duracaoSegundos / 60)} min`,
            `${(p.distanciaMetros / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km`,
          ])}
        />
      </>
    );
  }

  if (secao === 'sintomas') {
    const lista = (perfil.sintomas ?? []).filter(
      (s) => dentro(s.dataHora, periodo) && (!tipo || s.intensidade === tipo) && contem(`${s.titulo} ${s.descricao ?? ''}`, busca),
    );
    return (
      <>
        <div className="filtros">
          <Periodo valor={periodo} aoMudar={setPeriodo} />
          <Chips
            rotulo="Intensidade"
            opcoes={[
              { valor: '', rotulo: 'Todas' },
              { valor: 'LEVE', rotulo: 'Leve' },
              { valor: 'MODERADA', rotulo: 'Moderada' },
              { valor: 'FORTE', rotulo: 'Forte' },
            ]}
            valor={tipo}
            aoMudar={setTipo}
          />
          <Campo rotulo="Buscar sintoma" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Tabela
          colunas={['Dia e hora', 'Sintoma', 'Observação', 'Foto']}
          vazio="Nenhum sintoma neste filtro."
          linhas={lista.map((s) => [
            diaHora(s.dataHora),
            <span key="sintoma" className={s.intensidade === 'FORTE' ? 'dia-a-dia__sintoma--forte' : undefined}>
              {s.titulo}
            </span>,
            s.descricao ?? '—',
            s.fotoUrl ? (
              <a key="foto" href={s.fotoUrl} target="_blank" rel="noreferrer">
                <img src={s.fotoUrl} alt={`Foto: ${s.titulo}`} className="dia-a-dia__foto" />
              </a>
            ) : (
              '—'
            ),
          ])}
        />
      </>
    );
  }

  if (secao === 'cio') {
    const ciclos = perfil.cio?.ciclos ?? [];
    const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);
    return (
      <Tabela
        colunas={['Começou', 'Terminou', 'Duração', 'Desde o anterior']}
        vazio="Nenhum cio registrado."
        linhas={ciclos.map((c, i) => {
          const anterior = ciclos[i + 1];
          return [
            dataBr(c.inicio),
            c.fim ? dataBr(c.fim) : 'em andamento',
            c.fim ? `${dias(c.inicio, c.fim) + 1} dias` : '—',
            anterior ? `${dias(anterior.inicio, c.inicio)} dias` : '—',
          ];
        })}
      />
    );
  }

  if (secao === 'vacinas') {
    const hoje = hojeIso;
    const situacao = (v: NonNullable<Perfil['vacinas']>[number]) => {
      const maisNova = !(perfil.vacinas ?? []).some(
        (o) => o !== v && (o.nomeVacina ?? '').toLowerCase() === (v.nomeVacina ?? '').toLowerCase() && (o.dataAplicacao ?? '') > (v.dataAplicacao ?? ''),
      );
      if (!maisNova) return 'REFORCADA';
      if (!v.dataProximaDose) return 'SEM_PROXIMA';
      return v.dataProximaDose < hoje ? 'ATRASADA' : 'EM_DIA';
    };
    const ROTULO: Record<string, string> = { EM_DIA: 'Em dia', ATRASADA: 'Atrasada', SEM_PROXIMA: 'Sem próxima dose', REFORCADA: 'Já reforçada' };
    const lista = [...(perfil.vacinas ?? [])]
      .reverse()
      .filter((v) => contem(v.nomeVacina, busca) && (!tipo || situacao(v) === tipo));
    return (
      <>
        <div className="filtros">
          <Chips
            rotulo="Situação"
            opcoes={[
              { valor: '', rotulo: 'Todas' },
              { valor: 'EM_DIA', rotulo: 'Em dia' },
              { valor: 'ATRASADA', rotulo: 'Atrasadas' },
              { valor: 'SEM_PROXIMA', rotulo: 'Sem próxima dose' },
            ]}
            valor={tipo}
            aoMudar={setTipo}
          />
          <Campo rotulo="Buscar vacina" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Tabela
          colunas={['Vacina', 'Aplicada em', 'Próxima dose', 'Situação']}
          vazio="Nenhuma vacina neste filtro."
          linhas={lista.map((v) => [
            v.nomeVacina,
            dataBr(v.dataAplicacao),
            v.dataProximaDose ? dataBr(v.dataProximaDose) : '—',
            <span key="situacao" className={situacao(v) === 'ATRASADA' ? 'perfil__atrasada' : undefined}>
              {ROTULO[situacao(v)]}
            </span>,
          ])}
        />
      </>
    );
  }

  if (secao === 'exames') {
    const lista = (perfil.exames ?? []).filter((e) => dentro(e.dataRealizacao, periodo) && contem(`${e.tipoExame} ${e.resultado ?? ''}`, busca));
    return (
      <>
        <div className="filtros">
          <Periodo valor={periodo} aoMudar={setPeriodo} />
          <Campo rotulo="Buscar exame ou resultado" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Tabela
          colunas={['Exame', 'Data', 'Resultado']}
          vazio="Nenhum exame neste filtro."
          linhas={lista.map((e) => [e.tipoExame, dataBr(e.dataRealizacao), e.resultado ?? '—'])}
        />
      </>
    );
  }

  if (secao === 'medicamentos') {
    const SITUACAO_REMEDIO: Record<string, string> = { ATIVO: 'Em uso', FINALIZADO: 'Finalizado', SUSPENSO: 'Suspenso' };
    const lista = (perfil.medicamentos ?? []).filter((m) => (!tipo || m.status === tipo) && contem(m.medicamento, busca));
    return (
      <>
        <div className="filtros">
          <Chips
            rotulo="Situação"
            opcoes={[
              { valor: '', rotulo: 'Todos' },
              { valor: 'ATIVO', rotulo: 'Em uso' },
              { valor: 'FINALIZADO', rotulo: 'Finalizados' },
              { valor: 'SUSPENSO', rotulo: 'Suspensos' },
            ]}
            valor={tipo}
            aoMudar={setTipo}
          />
          <Campo rotulo="Buscar medicamento" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Tabela
          colunas={['Medicamento', 'Dose', 'Começou', 'Situação']}
          vazio="Nenhum medicamento neste filtro."
          linhas={lista.map((m) => [m.medicamento, m.dosagem, dataBr(m.dataInicio), SITUACAO_REMEDIO[m.status ?? ''] ?? m.status])}
        />
      </>
    );
  }

  // alergias
  const GRAVIDADE: Record<string, string> = { LEVE: 'Leve', MODERADA: 'Moderada', GRAVE: 'Grave' };
  const TIPO_ALERGIA: Record<string, string> = {
    ALERGIA: 'Alergia',
    RESTRICAO_ALIMENTAR: 'Restrição alimentar',
    RESTRICAO_MEDICAMENTOSA: 'Restrição a remédio',
    OUTRA: 'Outra',
  };
  const lista = (perfil.alergias ?? []).filter((a) => (!tipo || a.gravidade === tipo) && contem(a.descricao, busca));
  return (
    <>
      <div className="filtros">
        <Chips
          rotulo="Gravidade"
          opcoes={[
            { valor: '', rotulo: 'Todas' },
            { valor: 'LEVE', rotulo: 'Leve' },
            { valor: 'MODERADA', rotulo: 'Moderada' },
            { valor: 'GRAVE', rotulo: 'Grave' },
          ]}
          valor={tipo}
          aoMudar={setTipo}
        />
        <Campo rotulo="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      <Tabela
        colunas={['Descrição', 'Tipo', 'Gravidade']}
        vazio="Nada neste filtro."
        linhas={lista.map((a) => [a.descricao, TIPO_ALERGIA[a.tipo ?? ''] ?? a.tipo, GRAVIDADE[a.gravidade ?? ''] ?? a.gravidade])}
      />
    </>
  );
}
