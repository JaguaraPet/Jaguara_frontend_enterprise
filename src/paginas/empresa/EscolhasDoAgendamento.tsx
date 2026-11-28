import { Botao } from '../../componentes';

type Opcao = { id: string; nome: string };

/** Lista de escolhas que cresce: o primeiro é o principal, os outros entram "a mais". */
export function ListaDeEscolhas({
  rotulo,
  rotuloMais,
  vazio,
  valores,
  aoMudar,
  grupos,
  maximo,
  todosRemoviveis,
}: {
  rotulo: (i: number) => string;
  rotuloMais: string;
  vazio: string;
  valores: string[];
  aoMudar: (valores: string[]) => void;
  grupos: { rotulo?: string; opcoes: Opcao[] }[];
  maximo: number;
  /** Sem principal: até o primeiro sai (os recursos a mais). */
  todosRemoviveis?: boolean;
}) {
  const usadas = new Set(valores.filter(Boolean));
  const opcoes = (atual: string) =>
    grupos.map((g) => {
      const itens = g.opcoes
        .filter((o) => o.id === atual || !usadas.has(o.id))
        .map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ));
      return g.rotulo ? (
        <optgroup key={g.rotulo} label={g.rotulo}>
          {itens}
        </optgroup>
      ) : (
        itens
      );
    });
  const total = grupos.reduce((n, g) => n + g.opcoes.length, 0);
  return (
    <div className="pedido__lista">
      {valores.map((v, i) => (
        <div key={i} className="pedido__escolha">
          <label className="admin__selecao">
            {rotulo(i)}
            <select value={v} onChange={(e) => aoMudar(valores.map((x, j) => (j === i ? e.target.value : x)))}>
              <option value="">{i === 0 ? vazio : 'Escolha'}</option>
              {opcoes(v)}
            </select>
          </label>
          {(i > 0 || todosRemoviveis) && (
            <Botao variante="texto" icone="close" aria-label={`Tirar: ${rotulo(i)}`} onClick={() => aoMudar(valores.filter((_, j) => j !== i))}>
              Tirar
            </Botao>
          )}
        </div>
      ))}
      {valores.length < Math.min(maximo, total) && valores[valores.length - 1] !== '' && (
        <Botao variante="texto" icone="plus" onClick={() => aoMudar([...valores, ''])}>
          {rotuloMais}
        </Botao>
      )}
    </div>
  );
}
