import { Icone } from './Icone';

interface Props {
  pagina: number;
  total: number;
  quantidade: number;
  aoMudar: (pagina: number) => void;
  rotulo?: string;
}

/** Anterior, "Página 2 de 5" e Próxima. Some quando tudo cabe numa página. */
export function Paginacao({ pagina, total, quantidade, aoMudar, rotulo = 'Paginação' }: Props) {
  if (total <= 1) return null;
  return (
    <nav className="paginacao" aria-label={rotulo}>
      <button
        type="button"
        className="agenda__seta"
        onClick={() => aoMudar(pagina - 1)}
        disabled={pagina === 1}
        aria-label="Página anterior"
      >
        <Icone nome="chevron-left" tamanho={22} />
      </button>
      <span aria-live="polite">
        Página {pagina} de {total} · {quantidade} {quantidade === 1 ? 'item' : 'itens'}
      </span>
      <button
        type="button"
        className="agenda__seta"
        onClick={() => aoMudar(pagina + 1)}
        disabled={pagina === total}
        aria-label="Próxima página"
      >
        <Icone nome="chevron-right" tamanho={22} />
      </button>
    </nav>
  );
}
