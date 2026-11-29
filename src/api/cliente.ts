import createClient from 'openapi-fetch';
import { URL_API } from './config';
import type { paths } from './esquema';
import { sessao } from './sessao';

export { URL_API };

/**
 * Cliente tipado gerado do contrato OpenAPI (JAG-95): rotas, parâmetros e respostas
 * vêm de src/api/esquema.ts, sem tipos escritos à mão.
 */
export const api = createClient<paths>({
  baseUrl: URL_API,
  // Resolve o fetch a cada chamada (permite trocar o fetch global nos testes).
  fetch: (requisicao) => buscarSemTravar(requisicao),
});

/**
 * Sem rede, ou com o pedido barrado pelo navegador, a chamada vira uma resposta de erro comum
 * (problem+json): a tela mostra a mensagem e o botão para de carregar.
 */
export async function buscarSemTravar(requisicao: Request): Promise<Response> {
  try {
    return await globalThis.fetch(requisicao);
  } catch {
    return new Response(
      JSON.stringify({
        title: 'Sem conexão com o servidor',
        detail: 'Confira a internet e tente de novo em instantes.',
        status: 503,
      }),
      { status: 503, headers: { 'content-type': 'application/problem+json' } },
    );
  }
}

const repetidas = new WeakSet<Request>();

api.use({
  onRequest({ request }) {
    if (sessao.accessToken) {
      request.headers.set('Authorization', `Bearer ${sessao.accessToken}`);
    }
    return request;
  },
  /** Access token vencido: renova pelo refresh token e repete a requisição uma vez (JAG-140). */
  async onResponse({ request, response }) {
    if (response.status !== 401 || repetidas.has(request) || !sessao.accessToken) {
      return response;
    }
    if (!(await sessao.renovar())) return response;
    const novamente = new Request(request, {
      headers: new Headers(request.headers),
    });
    novamente.headers.set('Authorization', `Bearer ${sessao.accessToken}`);
    repetidas.add(novamente);
    return fetch(novamente);
  },
});
