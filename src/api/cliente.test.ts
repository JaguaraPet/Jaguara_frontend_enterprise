import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './cliente';

describe('cliente da API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pedido barrado pelo navegador (CORS ou sem rede) vira erro com mensagem, sem deixar a tela carregando', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const { error } = await api.GET('/admin/pagamentos/configuracao');
    expect(error).toMatchObject({ title: 'Sem conexão com o servidor' });
  });
});
