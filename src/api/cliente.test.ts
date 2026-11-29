import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './cliente';
import { sessao } from './sessao';

describe('cliente da API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('login vencido ao salvar: renova e repete o pedido com os mesmos dados, sem travar o botão', async () => {
    let token = 'velho';
    vi.spyOn(sessao, 'accessToken', 'get').mockImplementation(() => token);
    vi.spyOn(sessao, 'renovar').mockImplementation(() => {
      token = 'novo';
      return Promise.resolve(true);
    });
    const corpos: string[] = [];
    const autorizacoes: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (r: Request) => {
        autorizacoes.push(r.headers.get('Authorization') ?? '');
        corpos.push(await r.text());
        return autorizacoes.length === 1
          ? new Response(JSON.stringify({ title: 'Sessão expirada', status: 401 }), { status: 401, headers: { 'content-type': 'application/problem+json' } })
          : new Response(JSON.stringify({ total: 0 }), { status: 201, headers: { 'content-type': 'application/json' } });
      }),
    );
    const { data, error } = await api.POST('/admin/pagamentos/configuracao' as never, { body: { nome: 'Luna' } } as never);
    expect(error).toBeUndefined();
    expect(data).toEqual({ total: 0 });
    expect(autorizacoes).toEqual(['Bearer velho', 'Bearer novo']);
    expect(corpos).toEqual(['{"nome":"Luna"}', '{"nome":"Luna"}']);
  });

  it('pedido barrado pelo navegador (CORS ou sem rede) vira erro com mensagem, sem deixar a tela carregando', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const { error } = await api.GET('/admin/pagamentos/configuracao');
    expect(error).toMatchObject({ title: 'Sem conexão com o servidor' });
  });
});
