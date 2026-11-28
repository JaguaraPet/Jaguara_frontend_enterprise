import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Sem os globais do Vitest, a limpeza do DOM entre testes é feita aqui.
afterEach(() => {
  cleanup();
});

/*
 * Os testes trocam o fetch por um falso (vi.stubGlobal) e devolvem o original no fim. Entre devolver
 * e desmontar a tela, uma busca atrasada ia para a rede de verdade e derrubava a rodada sem motivo.
 * O "original" dos testes é este: responde na hora "serviço indisponível", sem acessar a rede.
 */
globalThis.fetch = (() =>
  Promise.resolve(
    new Response(JSON.stringify({ title: 'Sem rede nos testes' }), {
      status: 503,
      headers: { 'Content-Type': 'application/problem+json' },
    }),
  )) as typeof fetch;
