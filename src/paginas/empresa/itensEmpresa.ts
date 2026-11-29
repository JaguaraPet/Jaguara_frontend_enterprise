import type { ItemMenu } from '../../layout/LayoutComMenu';

/**
 * Itens da web Enterprise, agrupados pelo que a pessoa faz (UX-01, seção 4). Cada funcionário
 * vê só os itens liberados pelo perfil dele (RN20); a conta da empresa tem todas as permissões.
 */
export const itensEmpresa: (ItemMenu & { descricao: string })[] = [
  { grupo: 'Operação', rotulo: 'Hoje', icone: 'home-outline', caminho: '/', descricao: 'O dia da empresa num lugar só' },
  { grupo: 'Operação', rotulo: 'Agenda', icone: 'calendar-month-outline', caminho: '/agenda', permissao: 'agenda:ler', descricao: 'Semana por profissional e sala, com os atendimentos' },
  { grupo: 'Operação', rotulo: 'Pedidos', icone: 'clipboard-text-clock-outline', caminho: '/solicitacoes', permissao: 'agenda:editar', descricao: 'Pedidos de agendamento dos tutores' },
  { grupo: 'Operação', rotulo: 'Vendas', icone: 'cart-outline', caminho: '/vendas', permissao: 'pedido:gerenciar', descricao: 'Reservas de produtos pelo app e venda no balcão' },
  { grupo: 'Clientes', rotulo: 'Clientes', icone: 'account-group-outline', caminho: '/clientes', permissao: 'cliente:ler', descricao: 'Tutores, pets e termos de consentimento' },
  { grupo: 'Clientes', rotulo: 'Pets', icone: 'paw', caminho: '/pets', permissao: 'cliente:ler', descricao: 'Pets dos clientes e compartilhados com a empresa' },
  { grupo: 'Clientes', rotulo: 'Avaliações', icone: 'star-outline', caminho: '/avaliacoes', permissao: 'atendimento:ler', descricao: 'Notas e comentários dos tutores' },
  { grupo: 'Clientes', rotulo: 'Conversas', icone: 'chat-outline', caminho: '/chat', permissao: 'chat:usar', descricao: 'Mensagens com os tutores' },
  { grupo: 'Gestão', rotulo: 'Catálogo', icone: 'medical-bag', caminho: '/catalogo', permissao: 'servico:ler', descricao: 'Serviços, produtos e estoque, planos mensais e salas' },
  { grupo: 'Gestão', rotulo: 'Hospedagem e creche', icone: 'bed', caminho: '/estadias', permissao: 'servico:ler', descricao: 'Diárias com entrada e saída, turmas da creche e baias do hotel' },
  { grupo: 'Gestão', rotulo: 'Expediente', icone: 'clock-outline', caminho: '/horarios', permissao: 'agenda:ler', descricao: 'Horário de cada profissional e sala' },
  { grupo: 'Gestão', rotulo: 'Equipe', icone: 'badge-account-horizontal-outline', caminho: '/funcionarios', tambem: ['/perfis', '/atividade'], permissao: 'funcionario:ler', descricao: 'Pessoas e convites, perfis de acesso e quem fez o quê' },
  { grupo: 'Gestão', rotulo: 'Pagamentos', icone: 'cash-multiple', caminho: '/pagamentos', permissao: 'financeiro:ler', descricao: 'Recebimentos e cobranças' },
  { grupo: 'Gestão', rotulo: 'Indicadores', icone: 'chart-line', caminho: '/indicadores', tambem: ['/relatorios'], permissao: 'relatorio:ler', descricao: 'Painel de atendimentos e faturamento, e relatórios em PDF' },
  { grupo: 'Conta', rotulo: 'Perfil da empresa', icone: 'storefront-outline', caminho: '/perfil-empresa', naConta: true, permissao: 'empresa:editar', descricao: 'O que o tutor vê no app e na sua página' },
  { grupo: 'Conta', rotulo: 'Plano', icone: 'crown-outline', caminho: '/plano', naConta: true, permissao: 'empresa:editar', descricao: 'Assinatura, teste grátis e limites' },
  { grupo: 'Conta', rotulo: 'Configurações', icone: 'cog-outline', caminho: '/configuracoes', naConta: true, descricao: 'Aparência, segurança da conta e privacidade' },
  { grupo: 'Conta', rotulo: 'Ajuda e suporte', icone: 'help-circle-outline', caminho: '/suporte', naConta: true, descricao: 'Chamados com a equipe do Jaguara' },
];
