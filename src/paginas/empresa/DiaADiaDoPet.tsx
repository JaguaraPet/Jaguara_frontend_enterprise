import type { components } from '../../api/esquema';
import { CartaoComHistorico } from './HistoricoDoPet';
import type { SecaoDoHistorico } from './HistoricoDoPet';
import { dataBr } from './pets';

type Perfil = components['schemas']['PerfilPetEmpresa'];
type Ponto = { data: string; pesoKg: number; origem?: 'FAMILIA' | 'EMPRESA'; quem?: string };

const kg = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;
const hora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/**
 * Curva de peso em SVG: o tempo na horizontal (proporcional às datas) e o peso na vertical, com
 * o ponto mais recente em destaque. Para leitor de tela, uma frase com o primeiro e o último peso.
 */
export function CurvaDePeso({ pesos }: { pesos: Ponto[] }) {
  const L = 560;
  const A = 180;
  const M = 16;
  const tempos = pesos.map((p) => Date.parse(p.data));
  const valores = pesos.map((p) => p.pesoKg);
  const menor = Math.min(...valores);
  const maior = Math.max(...valores);
  const folga = Math.max((maior - menor) * 0.1, maior === menor ? Math.max(0.5, maior * 0.05) : 0);
  const [min, max] = [Math.max(0, menor - folga), maior + folga];
  const [ini, fim] = [Math.min(...tempos), Math.max(...tempos)];
  const pontos = pesos.map((p, i) => ({
    x: M + (fim === ini ? (L - 2 * M) / 2 : ((tempos[i] - ini) / (fim - ini)) * (L - 2 * M)),
    y: M + (1 - (p.pesoKg - min) / (max - min)) * (A - 2 * M),
  }));
  const primeiro = pesos[0];
  const ultimo = pesos[pesos.length - 1];
  return (
    <figure className="dia-a-dia__curva">
      <svg
        viewBox={`0 0 ${L} ${A}`}
        role="img"
        aria-label={`Curva de peso: ${kg(primeiro.pesoKg)} em ${dataBr(primeiro.data)} e ${kg(ultimo.pesoKg)} em ${dataBr(ultimo.data)}, em ${pesos.length} ${pesos.length === 1 ? 'pesagem' : 'pesagens'}.`}
      >
        {[0, 0.5, 1].map((f) => (
          <line key={f} x1={0} x2={L} y1={M + f * (A - 2 * M)} y2={M + f * (A - 2 * M)} className="dia-a-dia__guia" />
        ))}
        <polyline points={pontos.map((p) => `${p.x},${p.y}`).join(' ')} className="dia-a-dia__linha" />
        {pontos.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={i === pontos.length - 1 ? 7.5 : 5}
            className={[
              'dia-a-dia__ponto',
              pesos[i].origem === 'EMPRESA' ? 'dia-a-dia__ponto--clinica' : '',
              i === pontos.length - 1 ? 'dia-a-dia__ponto--atual' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          />
        ))}
        {/* Área invisível maior em cada ponto: o balão aparece sem precisar acertar a bolinha. */}
        {pontos.map((p, i) => (
          <circle
            key={`alvo-${i}`}
            cx={p.x}
            cy={p.y}
            r={14}
            className="dia-a-dia__alvo"
            data-dica={`${kg(pesos[i].pesoKg)} em ${dataBr(pesos[i].data)} · ${
              pesos[i].origem === 'EMPRESA' ? `pesado na clínica${pesos[i].quem ? ` (${pesos[i].quem})` : ''}` : 'pesado pela família'
            }`}
          />
        ))}
      </svg>
      <figcaption className="dia-a-dia__eixo">
        <span className="dia-a-dia__ponta">
          <strong>{kg(primeiro.pesoKg)}</strong>
          {dataBr(primeiro.data)}
        </span>
        {pesos.length > 1 && (
          <span className="dia-a-dia__ponta dia-a-dia__ponta--fim">
            <strong>{kg(ultimo.pesoKg)}</strong>
            {dataBr(ultimo.data)}
          </span>
        )}
      </figcaption>
      <p className="dia-a-dia__legenda">
        <span className="dia-a-dia__item-legenda">
          <span className="dia-a-dia__bolinha" aria-hidden="true" /> Pesado pela família
        </span>
        {pesos.some((p) => p.origem === 'EMPRESA') && (
          <span className="dia-a-dia__item-legenda">
            <span className="dia-a-dia__bolinha dia-a-dia__bolinha--clinica" aria-hidden="true" /> Pesado na clínica
          </span>
        )}
      </p>
    </figure>
  );
}

/**
 * Dia a dia do pet que o tutor liberou para a empresa (peso, alimentação e rotinas), só para ler:
 * quem registra é a família, no app. Clicar num cartão abre o histórico completo dele, com filtros.
 */
export function DiaADiaDoPet({ perfil, aoAbrir }: { perfil: Perfil; aoAbrir: (secao: SecaoDoHistorico) => void }) {
  const liberada = (s: string) => perfil.secoes.includes(s as never);
  const pesos = perfil.pesos ?? [];
  const ultimo = pesos[pesos.length - 1];
  const anterior = pesos[pesos.length - 2];
  const plano = perfil.alimentacao?.plano;
  const refeicoes = perfil.alimentacao?.refeicoes ?? [];
  return (
    <div className="perfil__grade">
      {liberada('peso') && (
        <CartaoComHistorico
          aoAbrir={() => aoAbrir('peso')}
          titulo="Peso"
        >
          {ultimo && (
            <div className="dia-a-dia__resumo">
              <strong className="dia-a-dia__atual">{kg(ultimo.pesoKg)}</strong>
              <span>em {dataBr(ultimo.data)}</span>
              {anterior && (
                <span className="dia-a-dia__variacao">
                  {ultimo.pesoKg === anterior.pesoKg
                    ? 'igual à pesagem anterior'
                    : `${ultimo.pesoKg > anterior.pesoKg ? '+' : '−'}${kg(Math.abs(Math.round((ultimo.pesoKg - anterior.pesoKg) * 100) / 100))} desde ${dataBr(anterior.data)}`}
                </span>
              )}
            </div>
          )}
          {pesos.length === 0 ? <p>A família ainda não registrou o peso.</p> : <CurvaDePeso pesos={pesos} />}
        </CartaoComHistorico>
      )}
      {liberada('alimentacao') && (
        <CartaoComHistorico
          aoAbrir={() => aoAbrir('alimentacao')}
          titulo="Alimentação"
          subtitulo={
            plano
              ? `${plano.alimento} · meta de ${plano.metaDiariaGramas} g por dia em ${plano.refeicoesPorDia} refeições${plano.limiteDiarioGramas ? ` · limite ${plano.limiteDiarioGramas} g` : ''}`
              : 'Sem plano alimentar.'
          }
        >
          {refeicoes.length === 0 ? (
            <p>Nenhuma refeição registrada nos últimos 7 dias.</p>
          ) : (
            <ul className="perfil__lista">
              {refeicoes.slice(0, 12).map((r) => (
                <li key={r.dataHora}>
                  {hora(r.dataHora)} · {r.alimento} · {r.quantidadeGramas} g
                </li>
              ))}
            </ul>
          )}
        </CartaoComHistorico>
      )}
      {liberada('rotinas') && (
        <CartaoComHistorico
          aoAbrir={() => aoAbrir('rotinas')}
          titulo="Rotinas"
          subtitulo={
            perfil.passeiosDaSemana?.passeios
              ? `Passeios nos últimos 7 dias: ${perfil.passeiosDaSemana.passeios}, ${(perfil.passeiosDaSemana.metros / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km em ${Math.round(perfil.passeiosDaSemana.segundos / 60)} min.`
              : 'Nenhum passeio gravado nos últimos 7 dias.'
          }
        >
          {(perfil.rotinas ?? []).length === 0 ? (
            <p>Nenhuma rotina ativa.</p>
          ) : (
            <ul className="perfil__lista">
              {perfil.rotinas!.map((r) => (
                <li key={`${r.titulo}-${r.regra}`}>
                  <strong>{r.titulo}</strong> · {r.regra}
                </li>
              ))}
            </ul>
          )}
        </CartaoComHistorico>
      )}
      {liberada('cio') && (
        <CartaoComHistorico
          aoAbrir={() => aoAbrir('cio')}
          titulo="Cio"
          subtitulo={
            perfil.cio?.resumo.emAndamento
              ? 'No cio agora.'
              : [
                  perfil.cio?.resumo.mediaDuracaoDias ? `Dura em média ${perfil.cio.resumo.mediaDuracaoDias} dias` : null,
                  perfil.cio?.resumo.mediaIntervaloDias ? `um ciclo a cada ${perfil.cio.resumo.mediaIntervaloDias} dias` : null,
                ]
                  .filter(Boolean)
                  .join(', ') || 'Fora do cio.'
          }
        >
          {(perfil.cio?.ciclos ?? []).length === 0 ? (
            <p>Nenhum cio registrado.</p>
          ) : (
            <ul className="perfil__lista">
              {perfil.cio!.ciclos.map((c) => (
                <li key={c.inicio}>
                  {dataBr(c.inicio)} {c.fim ? `a ${dataBr(c.fim)}` : '(em andamento)'}
                </li>
              ))}
            </ul>
          )}
          {perfil.cio?.resumo.proximoPelaMedia && !perfil.cio.resumo.emAndamento && (
            <p className="dia-a-dia__nota">Pela média dos registros, o próximo começaria por volta de {dataBr(perfil.cio.resumo.proximoPelaMedia)}.</p>
          )}
        </CartaoComHistorico>
      )}
      {liberada('sintomas') && (
        <CartaoComHistorico
          aoAbrir={() => aoAbrir('sintomas')}
          titulo="Sintomas anotados pela família"
          subtitulo="Últimos 90 dias. A família anota; o app não diagnostica."
        >
          {(perfil.sintomas ?? []).length === 0 ? (
            <p>Nenhum sintoma anotado.</p>
          ) : (
            <ul className="perfil__lista dia-a-dia__sintomas">
              {perfil.sintomas!.map((s) => (
                <li key={s.dataHora + s.titulo} className={s.intensidade === 'FORTE' ? 'dia-a-dia__sintoma--forte' : undefined}>
                  {s.fotoUrl && (
                    <a href={s.fotoUrl} target="_blank" rel="noreferrer">
                      <img src={s.fotoUrl} alt={`Foto: ${s.titulo}`} className="dia-a-dia__foto" />
                    </a>
                  )}
                  <span>
                    <strong>{s.titulo}</strong> · {hora(s.dataHora)}
                    {s.descricao && !s.titulo.startsWith(s.descricao.slice(0, 20)) ? ` · ${s.descricao}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CartaoComHistorico>
      )}
      <p className="dia-a-dia__nota">A família registra pelo app; aqui a empresa só vê o que o tutor liberou.</p>
    </div>
  );
}
