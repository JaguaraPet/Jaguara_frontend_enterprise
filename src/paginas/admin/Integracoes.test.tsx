import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditarIntegracao } from './EditarIntegracao';
import { EditarWebhook } from './EditarWebhook';
import { Integracoes } from './Integracoes';
import { Webhooks } from './Webhooks';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    }),
  );

/** Roteia o fetch falso por método e caminho e guarda os corpos enviados. */
function servidor(rotas: Record<string, (corpo: unknown) => Promise<Response>>) {
  const enviados: { rota: string; corpo: unknown }[] = [];
  const fetch = vi.fn(async (entrada: RequestInfo | URL) => {
    const req = entrada as Request;
    const caminho = new URL(req.url).pathname.replace('/v1', '');
    const rota = `${req.method} ${caminho}`;
    const texto = req.method === 'GET' ? '' : await req.text();
    const corpo = texto ? (JSON.parse(texto) as unknown) : undefined;
    enviados.push({ rota, corpo });
    const resposta = Object.entries(rotas).find(([r]) => rota.startsWith(r));
    return resposta ? resposta[1](corpo) : json({}, 404);
  });
  vi.stubGlobal('fetch', fetch);
  return enviados;
}

function abrir(inicio: string) {
  render(
    <MemoryRouter initialEntries={[inicio]}>
      <Routes>
        <Route path="/admin/integracoes" element={<Integracoes />} />
        <Route path="/admin/integracoes/nova" element={<EditarIntegracao />} />
        <Route path="/admin/integracoes/:integracaoId" element={<EditarIntegracao />} />
        <Route path="/admin/webhooks" element={<Webhooks />} />
        <Route path="/admin/webhooks/novo" element={<EditarWebhook />} />
        <Route path="/admin/webhooks/:webhookId" element={<EditarWebhook />} />
      </Routes>
    </MemoryRouter>,
  );
}

const google = {
  id: 'i1',
  nome: 'Google Agenda',
  tipo: 'CALENDARIO',
  endpointUrl: 'https://www.googleapis.com/calendar/v3',
  ativa: true,
  temCredenciais: true,
};

describe('Integrações e webhooks na administração (UC-27, UC-30)', () => {
  afterEach(() => {
    // Desmonta a tela antes de tirar o fetch falso: senão uma busca atrasada vai para a rede de verdade.
    cleanup();
    vi.unstubAllGlobals();
  });

  it('CT-27-01: deve salvar a integração numa tela própria e testar o serviço sem mostrar as credenciais', async () => {
    const enviados = servidor({
      'GET /admin/integracoes': () => json([google]),
      'POST /admin/integracoes/i1/teste': () => json({ ok: true, status: 200, detalhe: 'O serviço respondeu.' }),
      'POST /admin/integracoes': () => json(google, 201),
    });
    abrir('/admin/integracoes');
    const tabela = await screen.findByRole('table');
    expect(within(tabela).getByText('Google Agenda')).toBeInTheDocument();
    expect(within(tabela).getByText('Calendário')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Testar' }));
    expect(await screen.findByText('Google Agenda: serviço no ar')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Nova integração' }));
    await userEvent.type(await screen.findByLabelText('Nome'), 'Mercado Pago');
    await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'PAGAMENTO');
    await userEvent.type(screen.getByLabelText('Endereço do serviço'), 'https://api.mercadopago.com');
    await userEvent.type(screen.getByLabelText('Credenciais'), 'TEST-123');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar integração' }));
    expect(await screen.findByText('Integração salva')).toBeInTheDocument();
    expect(enviados.find((e) => e.rota === 'POST /admin/integracoes')?.corpo).toEqual({
      nome: 'Mercado Pago',
      tipo: 'PAGAMENTO',
      endpointUrl: 'https://api.mercadopago.com',
      credenciais: 'TEST-123',
    });
  });

  it('UC-27: deve alterar sem trocar as credenciais e recusar a exclusão com webhook ligado', async () => {
    const enviados = servidor({
      'GET /admin/integracoes': () => json([google]),
      'PATCH /admin/integracoes/i1': () => json(google),
      'DELETE /admin/integracoes/i1': () =>
        json({ title: 'Conflito', detail: 'Há 1 webhook ligado a esta integração. Exclua o webhook antes.' }, 409),
    });
    abrir('/admin/integracoes/i1');
    const nome = await screen.findByLabelText('Nome');
    expect(nome).toHaveValue('Google Agenda');
    await userEvent.click(screen.getByRole('button', { name: 'Excluir integração' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText(/Exclua o webhook antes/)).toBeInTheDocument();

    await userEvent.clear(nome);
    await userEvent.type(nome, 'Google Calendar');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alteração' }));
    expect(await screen.findByText('Integração Google Calendar alterada')).toBeInTheDocument();
    expect(enviados.find((e) => e.rota === 'PATCH /admin/integracoes/i1')?.corpo).toEqual({
      nome: 'Google Calendar',
      endpointUrl: 'https://www.googleapis.com/calendar/v3',
      parametros: '',
    });
  });

  it('CT-30-01: deve salvar o webhook e mostrar o segredo uma única vez', async () => {
    servidor({
      'GET /admin/webhooks': () => json([]),
      'POST /admin/webhooks': () =>
        json(
          {
            id: 'w1',
            url: 'https://parceiro.exemplo.com/hook',
            eventos: ['agendamento.criado'],
            ativo: true,
            segredo: 'segredo-gerado-pela-api',
          },
          201,
        ),
    });
    abrir('/admin/webhooks');
    expect(await screen.findByText('Nenhum webhook cadastrado')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Novo webhook' }));
    await userEvent.type(await screen.findByLabelText('URL HTTPS do parceiro'), 'https://parceiro.exemplo.com/hook');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar webhook' }));
    expect(await screen.findByText('Escolha pelo menos um evento.')).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Agendamento criado'));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar webhook' }));
    expect(await screen.findByText(/segredo-gerado-pela-api/)).toBeInTheDocument();
  });

  it('CT-30-02: deve explicar por que a URL foi recusada', async () => {
    servidor({
      'POST /admin/webhooks': () =>
        json(
          {
            title: 'Dados inválidos',
            campos: [{ campo: 'url', mensagem: 'Use uma URL HTTPS: os eventos só são enviados por conexão segura (RN36).' }],
          },
          422,
        ),
    });
    abrir('/admin/webhooks/novo');
    await userEvent.type(await screen.findByLabelText('URL HTTPS do parceiro'), 'http://parceiro.exemplo.com');
    await userEvent.click(screen.getByLabelText('Pagamento confirmado'));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar webhook' }));
    expect(await screen.findByText(/Use uma URL HTTPS/)).toBeInTheDocument();
  });

  it('CT-30-03: deve mudar a URL e excluir o webhook com confirmação', async () => {
    const hook = { id: 'w1', url: 'https://parceiro.exemplo.com/hook', eventos: ['agendamento.criado'], ativo: true };
    const enviados = servidor({
      'GET /admin/webhooks': () => json([hook]),
      'PATCH /admin/webhooks/w1': () => json(hook),
      'DELETE /admin/webhooks/w1': () => Promise.resolve(new Response(null, { status: 204 })),
    });
    abrir('/admin/webhooks');
    await userEvent.click(await screen.findByRole('link', { name: 'Alterar o webhook https://parceiro.exemplo.com/hook' }));
    const url = await screen.findByLabelText('URL HTTPS do parceiro');
    await userEvent.clear(url);
    await userEvent.type(url, 'https://parceiro.exemplo.com/v2');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alteração' }));
    expect(await screen.findByText('Webhook alterado')).toBeInTheDocument();
    expect(enviados.find((e) => e.rota === 'PATCH /admin/webhooks/w1')?.corpo).toEqual({
      url: 'https://parceiro.exemplo.com/v2',
      eventos: ['agendamento.criado'],
    });

    await userEvent.click(await screen.findByRole('link', { name: /Alterar o webhook/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir webhook' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Webhook excluído')).toBeInTheDocument();
    expect(enviados.some((e) => e.rota === 'DELETE /admin/webhooks/w1')).toBe(true);
  });
});
