import type { ItemMenu } from '../../layout/LayoutComMenu';

/**
 * Itens da web Enterprise, agrupados pelo que a pessoa faz (UX-01, seção 4). Cada funcionário
 * vê só os itens liberados pelo perfil dele (RN20); a conta da empresa tem todas as permissões.
 */
export const itensEmpresa: (ItemMenu & { descricao: string })[] = [
  { grupo: 'Operação', rotulo: 'Hoje', icone: 'home-outline', caminho: '/', descricao: 'O dia da clínica num lugar só' },
  { grupo: 'Operação', rotulo: 'Agenda', icone: 'calendar-month-outline', caminho: '/agenda', permissao: 'agenda:ler', descricao: 'Semana por profissional e sala, com os atendimentos' },
  { grupo: 'Operação', rotulo: 'Pedidos', icone: 'clipboard-text-clock-outline', caminho: '/solicitacoes', permissao: 'agenda:editar', descricao: 'Pedidos de agendamento dos tutores' },
  { grupo: 'Clientes', rotulo: 'Clientes', icone: 'account-group-outline', caminho: '/clientes', permissao: 'cliente:ler', descricao: 'Tutores, pets e termos de consentimento' },
  { grupo: 'Clientes', rotulo: 'Pets', icone: 'paw', caminho: '/pets', permissao: 'cliente:ler', descricao: 'Pets compartilhados com a clínica' },
  { grupo: 'Clientes', rotulo: 'Avaliações', icone: 'star-outline', caminho: '/avaliacoes', permissao: 'atendimento:ler', descricao: 'Notas e comentários dos tutores' },
  { grupo: 'Clientes', rotulo: 'Conversas', icone: 'chat-outline', caminho: '/chat', permissao: 'chat:usar', descricao: 'Mensagens com os tutores' },
  { grupo: 'Gestão', rotulo: 'Serviços', icone: 'medical-bag', caminho: '/catalogo', permissao: 'servico:ler', descricao: 'Serviços, preços e salas' },
  { grupo: 'Gestão', rotulo: 'Expediente', icone: 'clock-outline', caminho: '/horarios', permissao: 'agenda:ler', descricao: 'Horário de cada profissional e sala' },
  { grupo: 'Gestão', rotulo: 'Equipe', icone: 'badge-account-horizontal-outline', caminho: '/funcionarios', permissao: 'funcionario:ler', descricao: 'Funcionários e convites' },
  { grupo: 'Gestão', rotulo: 'Perfis de acesso', icone: 'shield-account-outline', caminho: '/perfis', permissao: 'funcionario:ler', descricao: 'O que cada perfil da equipe pode fazer' },
  { grupo: 'Gestão', rotulo: 'Pagamentos', icone: 'cash-multiple', caminho: '/pagamentos', permissao: 'financeiro:ler', descricao: 'Recebimentos e cobranças' },
  { grupo: 'Gestão', rotulo: 'Indicadores', icone: 'chart-line', caminho: '/indicadores', permissao: 'relatorio:ler', descricao: 'Atendimentos, faturamento e serviços mais pedidos' },
  { grupo: 'Gestão', rotulo: 'Relatórios', icone: 'file-chart-outline', caminho: '/relatorios', permissao: 'relatorio:ler', descricao: 'Relatórios em tela e em PDF' },
  { grupo: 'Gestão', rotulo: 'Atividade da equipe', icone: 'history', caminho: '/atividade', permissao: 'funcionario:ler', descricao: 'Quem fez o quê e quando' },
  { grupo: 'Conta', rotulo: 'Perfil da empresa', icone: 'storefront-outline', caminho: '/perfil-empresa', permissao: 'empresa:editar', descricao: 'O que o tutor vê no app e na sua página' },
  { grupo: 'Conta', rotulo: 'Plano', icone: 'crown-outline', caminho: '/plano', permissao: 'empresa:editar', descricao: 'Assinatura, teste grátis e limites' },
  { grupo: 'Conta', rotulo: 'Configurações', icone: 'cog-outline', caminho: '/configuracoes', descricao: 'Aparência, segurança da conta e privacidade' },
];
