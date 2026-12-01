import { useEffect, useRef } from 'react';

/** De quanto em quanto tempo a tela aberta busca de novo na API. */
export const ATUALIZAR_MS = 20_000;

/**
 * Mantém a tela em dia sem F5: com a aba do navegador à vista, chama `recarregar` a cada 20
 * segundos e também quando a pessoa volta para a aba. Serve para pedidos, vendas, agenda e o
 * Hoje, que mudam pelo app do tutor.
 */
export function useAtualizarSozinho(recarregar: () => void, intervalo = ATUALIZAR_MS) {
  const atual = useRef(recarregar);
  useEffect(() => {
    atual.current = recarregar;
  }, [recarregar]);

  useEffect(() => {
    const visivel = () => document.visibilityState !== 'hidden';
    const id = window.setInterval(() => {
      if (visivel()) atual.current();
    }, intervalo);
    const voltou = () => {
      if (visivel()) atual.current();
    };
    document.addEventListener('visibilitychange', voltou);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', voltou);
    };
  }, [intervalo]);
}
