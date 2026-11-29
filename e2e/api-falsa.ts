import type { Page, Route } from '@playwright/test';

/** Endereço que a web usa nos testes (VITE_API_URL do playwright.config.ts). */
export const API = 'http://api.teste/v1';

export const SENHA = 'Senha@123';

const base64url = (texto: string) => Buffer.from(texto).toString('base64url');

/** JWT só para a web ler o conteúdo; a assinatura não importa porque a API é simulada. */
export function tokenFalso(dados: { sub: string; tipo: string; perfil: string; empresaId?: string; permissoes: string[] }) {
  return [base64url('{"alg":"none"}'), base64url(JSON.stringify({ ...dados, iat: 0 })), 'assinatura'].join('.');
}

export const PROPRIETARIO = {
  sub: 'e1',
  tipo: 'EMPRESA',
  perfil: 'Proprietário',
  empresaId: 'e1',
  permissoes: [
    'agenda:ler',
    'agenda:editar',
    'servico:ler',
    'servico:editar',
    'recurso:editar',
    'cliente:ler',
    'funcionario:ler',
    'relatorio:ler',
    'financeiro:ler',
    'financeiro:configurar',
    'chat:usar',
  ],
};

export type Solicitacao = {
  id: string;
  servico: string;
  pet: string;
  tutor: string;
  dataHoraDesejada: string;
  status: string;
  observacoes?: string;
  motivoRecusa?: string;
};

export type Servico = {
  id: string;
  nome: string;
  categoria: string;
  preco: number;
  duracaoMinutos: number;
  descricao: string;
  ativo: boolean;
};

/** Estado da empresa simulada, que os testes leem depois das ações. */
export interface Estado {
  solicitacoes: Solicitacao[];
  servicos: Servico[];
  agendamentos: { solicitacaoId: string; profissionalId?: string }[];
  tentativasLogin: number;
}

const json = (route: Route, corpo: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: status >= 400 ? 'application/problem+json' : 'application/json',
    body: corpo === null ? '' : JSON.stringify(corpo),
  });

/** Liga a API simulada na página: login, solicitações, catálogo e o que a agenda pede. */
export async function simularApi(page: Page, inicial: Partial<Estado> = {}): Promise<Estado> {
  const estado: Estado = {
    solicitacoes: [],
    servicos: [],
    agendamentos: [],
    tentativasLogin: 0,
    ...inicial,
  };
  const tokens = {
    accessToken: tokenFalso(PROPRIETARIO),
    refreshToken: 'refresh-falso',
    expiraEm: new Date(Date.now() + 3_600_000).toISOString(),
  };

  await page.route(`${API}/**`, async (route) => {
    const pedido = route.request();
    const url = new URL(pedido.url());
    const caminho = url.pathname.replace('/v1', '');
    const metodo = pedido.method();
    const corpo = (pedido.postDataJSON() ?? {}) as Record<string, unknown>;

    if (metodo === 'POST' && caminho === '/auth/login') {
      estado.tentativasLogin += 1;
      if (corpo.senha !== SENHA) {
        return json(route, { title: 'E-mail ou senha incorretos', codigo: 'CREDENCIAIS_INVALIDAS' }, 401);
      }
      return json(route, tokens);
    }
    // Recarregar a página renova a sessão pelo refresh token guardado, como na API real.
    if (caminho === '/auth/renovacao') {
      return corpo.refreshToken === tokens.refreshToken ? json(route, tokens) : json(route, { title: 'Sessão expirada' }, 401);
    }
    if (caminho === '/auth/logout') return json(route, null, 204);

    if (metodo === 'GET' && caminho === '/solicitacoes') {
      const status = url.searchParams.get('status');
      return json(route, estado.solicitacoes.filter((s) => !status || s.status === status));
    }
    const aceite = caminho.match(/^\/solicitacoes\/([^/]+)\/aceite$/);
    if (metodo === 'POST' && aceite) {
      const s = estado.solicitacoes.find((x) => x.id === aceite[1]);
      if (!s || s.status !== 'PENDENTE') return json(route, { title: 'Solicitação já respondida' }, 409);
      s.status = 'ACEITA';
      estado.agendamentos.push({ solicitacaoId: s.id, profissionalId: corpo.profissionalId as string | undefined });
      return json(route, { id: `a-${s.id}`, status: 'AGENDADO' });
    }
    const recusa = caminho.match(/^\/solicitacoes\/([^/]+)\/recusa$/);
    if (metodo === 'POST' && recusa) {
      const s = estado.solicitacoes.find((x) => x.id === recusa[1]);
      if (!s) return json(route, { title: 'Não encontrada' }, 404);
      s.status = 'RECUSADA';
      s.motivoRecusa = String(corpo.motivo);
      return json(route, null, 204);
    }

    // Tela Hoje, a inicial da empresa: um dia sem agenda.
    if (metodo === 'GET' && caminho === '/empresas/e1/hoje') {
      return json(route, {
        data: new Date().toISOString().slice(0, 10),
        agenda: [],
        solicitacoes: { total: 0, itens: [] },
        cobrancas: null,
        vacinas: [],
        semana: { faturamento: null, atendimentos: 0 },
      });
    }
    if (metodo === 'GET' && caminho === '/empresas/e1/funcionarios') {
      return json(route, [{ id: 'f1', nome: 'Dra. Júlia Andrade', ativo: true, perfil: 'Profissional' }]);
    }
    if (metodo === 'GET' && caminho === '/empresas/e1/servicos') return json(route, estado.servicos);
    if (metodo === 'POST' && caminho === '/empresas/e1/servicos') {
      const novo = { ...(corpo as Omit<Servico, 'id'>), id: `s${estado.servicos.length + 1}` };
      estado.servicos.push(novo);
      return json(route, novo, 201);
    }

    // O resto (recursos, agenda, indicadores...) começa vazio.
    return metodo === 'GET' ? json(route, []) : json(route, { title: 'Rota não simulada' }, 501);
  });
  return estado;
}

/** Abre o login da empresa e entra com a senha certa. */
export async function entrar(page: Page) {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill('banho.cheiroso@exemplo.com');
  await page.getByLabel('Senha', { exact: true }).fill(SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('heading', { name: /Este é o dia d[ao] / }).waitFor();
}
