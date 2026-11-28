import { Botao, Campo } from '../../componentes';
import { SEM_FILTRO } from './filtroCatalogo';
import type { FiltroCatalogo } from './filtroCatalogo';

/**
 * Barra de busca e filtros igual em todas as abas do Catálogo: o texto, um filtro pelo grupo
 * (categoria, tipo ou serviço) e a situação.
 */
export function FiltrosCatalogo({
  filtro,
  aoMudar,
  rotuloBusca,
  rotuloGrupo,
  grupos,
  esgotados = false,
}: {
  filtro: FiltroCatalogo;
  aoMudar: (f: FiltroCatalogo) => void;
  rotuloBusca: string;
  rotuloGrupo: string;
  grupos: { valor: string; rotulo: string }[];
  esgotados?: boolean;
}) {
  const filtrando = filtro.busca !== '' || filtro.grupo !== '' || filtro.situacao !== '';
  return (
    <div className="filtros catalogo__filtros">
      <Campo rotulo={rotuloBusca} value={filtro.busca} onChange={(e) => aoMudar({ ...filtro, busca: e.target.value })} />
      <label>
        {rotuloGrupo}
        <select value={filtro.grupo} onChange={(e) => aoMudar({ ...filtro, grupo: e.target.value })}>
          <option value="">Todos</option>
          {grupos.map((g) => (
            <option key={g.valor} value={g.valor}>
              {g.rotulo}
            </option>
          ))}
        </select>
      </label>
      <label>
        Situação
        <select
          value={filtro.situacao}
          onChange={(e) => aoMudar({ ...filtro, situacao: e.target.value as FiltroCatalogo['situacao'] })}
        >
          <option value="">Todas</option>
          <option value="ativos">Ativos</option>
          <option value="inativos">Inativos</option>
          {esgotados && <option value="baixo">Estoque baixo ou esgotado</option>}
          {esgotados && <option value="esgotados">Esgotados</option>}
        </select>
      </label>
      {filtrando && (
        <Botao variante="texto" icone="close" onClick={() => aoMudar(SEM_FILTRO)}>
          Limpar filtros
        </Botao>
      )}
    </div>
  );
}

/** Lista vazia depois de filtrar: diz isso e oferece limpar. */
export function NadaComFiltro({ aoLimpar }: { aoLimpar: () => void }) {
  return (
    <div className="catalogo__nada" role="status">
      <p>Nada encontrado com essa busca e esses filtros.</p>
      <Botao variante="secundaria" onClick={aoLimpar}>
        Limpar filtros
      </Botao>
    </div>
  );
}
