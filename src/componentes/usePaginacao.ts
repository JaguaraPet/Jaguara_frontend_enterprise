import { useState } from 'react';

/** Fatia a lista em páginas; volta para a primeira quando a lista muda (nova busca ou filtro). */
export function usePaginacao<T>(lista: readonly T[], porPagina = 20) {
  const [estado, setEstado] = useState({ quantidade: lista.length, pagina: 1 });
  const total = Math.max(1, Math.ceil(lista.length / porPagina));
  const pagina = Math.min(estado.quantidade === lista.length ? estado.pagina : 1, total);
  return {
    itens: lista.slice((pagina - 1) * porPagina, pagina * porPagina),
    pagina,
    total,
    quantidade: lista.length,
    setPagina: (p: number) => setEstado({ quantidade: lista.length, pagina: p }),
  };
}
