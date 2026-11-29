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
/**
 * Cópia de cada pedido antes de ir para a rede: o fetch consome o corpo (os dados do formulário),
 * e sem a cópia não daria para repetir o pedido depois de renovar o login.
 */
const copias = new WeakMap<Request, Request>();

api.use({
  onRequest({ request }) {
    if (sessao.accessToken) {
      request.headers.set('Authorization', `Bearer ${sessao.accessToken}`);
    }
    if (sessao.accessToken && !repetidas.has(request)) copias.set(request, request.clone());
    return request;
  },
  /**
   * Access token vencido: renova pelo refresh token e repete a requisição uma vez (JAG-140), com o
   * mesmo corpo. Se a repetição falhar, a tela recebe a resposta de erro e o botão para de carregar.
   */
  async onResponse({ request, response }) {
    if (response.status !== 401 || repetidas.has(request) || !sessao.accessToken) {
      return response;
    }
    if (!(await sessao.renovar())) return response;
    try {
      const base = copias.get(request) ?? request;
      const novamente = new Request(base, { headers: new Headers(base.headers) });
      novamente.headers.set('Authorization', `Bearer ${sessao.accessToken}`);
      repetidas.add(novamente);
      return await buscarSemTravar(novamente);
    } catch {
      return response;
    }
  },
});
