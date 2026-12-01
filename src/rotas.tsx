import { createBrowserRouter } from 'react-router';
import { EmJanela, ListaComJanela } from './layout/EmJanela';
import type { RouteObject } from 'react-router';
import { LayoutComMenu } from './layout/LayoutComMenu';
import { Contas } from './paginas/admin/Contas';
import { Integracoes } from './paginas/admin/Integracoes';
import { EditarIntegracao } from './paginas/admin/EditarIntegracao';
import { EditarWebhook } from './paginas/admin/EditarWebhook';
import { itensAdmin } from './paginas/admin/itensAdmin';
import { Logs } from './paginas/admin/Logs';
import { PainelAdmin } from './paginas/admin/PainelAdmin';
import { PermissoesGlobais } from './paginas/admin/PermissoesGlobais';
import { Chamados } from './paginas/admin/Chamados';
import { Verificacoes } from './paginas/admin/Verificacoes';
import { Webhooks } from './paginas/admin/Webhooks';
import { Receita } from './paginas/admin/Receita';
import { RecebimentosJaguara } from './paginas/admin/RecebimentosJaguara';
import { Componentes } from './paginas/Componentes';
import { Agenda } from './paginas/empresa/Agenda';
import { RegistrarAtendimento } from './paginas/empresa/Atendimento';
import { Catalogo } from './paginas/empresa/Catalogo';
import { Vendas } from './paginas/empresa/Vendas';
import { EditarProduto } from './paginas/empresa/EditarProduto';
import { EditarRecurso } from './paginas/empresa/EditarRecurso';
import { EditarServico } from './paginas/empresa/EditarServico';
import { Chat } from './paginas/empresa/Chat';
import { Clientes } from './paginas/empresa/Clientes';
import { EditarCliente } from './paginas/empresa/EditarCliente';
import { NovoCliente } from './paginas/empresa/NovoCliente';
import { ConvidarFuncionario } from './paginas/empresa/ConvidarFuncionario';
import { Funcionarios } from './paginas/empresa/Funcionarios';
import { Horarios } from './paginas/empresa/Horarios';
import { HospedagemECreche } from './paginas/empresa/HospedagemECreche';
import { Indicadores } from './paginas/empresa/Indicadores';
import { NovoAgendamento } from './paginas/empresa/NovoAgendamento';
import { Pagamentos } from './paginas/empresa/Pagamentos';
import { Perfis } from './paginas/empresa/Perfis';
import { PerfilEmpresa } from './paginas/empresa/PerfilEmpresa';
import { Avaliacoes } from './paginas/empresa/Avaliacoes';
import { Suporte } from './paginas/empresa/Suporte';
import { Plano } from './paginas/empresa/Plano';
import { CadastrarPet } from './paginas/empresa/CadastrarPet';
import { Configuracoes } from './paginas/empresa/Configuracoes';
import { Atividade } from './paginas/empresa/Atividade';
import { Solicitacoes } from './paginas/empresa/Solicitacoes';
import { PerfilPet } from './paginas/empresa/PerfilPet';
import { PetsVinculados } from './paginas/empresa/PetsVinculados';
import { Relatorios } from './paginas/empresa/Relatorios';
import { itensEmpresa } from './paginas/empresa/itensEmpresa';
import { EmConstrucao } from './paginas/EmConstrucao';
import { Entrar } from './paginas/Entrar';
import { Inicio } from './paginas/empresa/Inicio';
import { CadastroEmpresa } from './paginas/publicas/CadastroEmpresa';
import { Demonstracao } from './paginas/publicas/Demonstracao';
import { ConfirmarEmail, PrimeiroAcesso } from './paginas/publicas/ConfirmarEmail';
import { RecuperarSenha, RedefinirSenha } from './paginas/publicas/RecuperarSenha';
import { TermoCliente } from './paginas/publicas/TermoCliente';
import { NaoEncontrada } from './paginas/publicas/NaoEncontrada';
import { RotaProtegida } from './sessao/RotaProtegida';
import { rotasDoSite } from './site/rotasSite';
import { AvisosPagamento } from './tempo-real/AvisosPagamento';

export const rotas: RouteObject[] = [
  // Páginas públicas
  {
    path: '/entrar',
    element: <Entrar tipos={['EMPRESA', 'FUNCIONARIO']} titulo="Entrar no Jaguara Enterprise" destino="/" />,
  },
  { path: '/cadastro', element: <CadastroEmpresa /> },
  { path: '/demonstracao', element: <Demonstracao /> },
  { path: '/confirmar-email', element: <ConfirmarEmail /> },
  { path: '/termo/:token', element: <TermoCliente /> },
  { path: '/primeiro-acesso', element: <PrimeiroAcesso /> },
  { path: '/recuperar-senha', element: <RecuperarSenha /> },
  { path: '/redefinir-senha', element: <RedefinirSenha /> },

  // Web Enterprise (UX-01, seção 4): empresa e funcionários.
  {
    path: '/',
    element: (
      <RotaProtegida tipos={['EMPRESA', 'FUNCIONARIO']} entrar="/entrar">
        <LayoutComMenu
          area="Enterprise"
          itens={itensEmpresa}
          sairPara="/entrar"
          extras={<AvisosPagamento />}
          configuracoes="/configuracoes"
        />
      </RotaProtegida>
    ),
    children: [
      { index: true, element: <Inicio /> },
      // Listas com cadastro em janela: a lista fica montada atrás da janela (rota filha).
      {
        path: 'agenda',
        element: <ListaComJanela><Agenda /></ListaComJanela>,
        children: [
          { path: 'novo', element: <EmJanela voltar="/agenda" rotulo="Novo agendamento"><NovoAgendamento /></EmJanela> },
          // O registro do atendimento também abre em janela, por cima da agenda.
          { path: ':agendamentoId/atendimento', element: <EmJanela voltar="/agenda" rotulo="Atendimento"><RegistrarAtendimento /></EmJanela> },
        ],
      },
      { path: 'solicitacoes', element: <Solicitacoes /> },
      { path: 'vendas', element: <Vendas /> },
      { path: 'horarios', element: <Horarios /> },
      {
        path: 'catalogo',
        element: <ListaComJanela><Catalogo /></ListaComJanela>,
        children: [
          { path: 'servicos/novo', element: <EmJanela voltar="/catalogo" rotulo="Novo serviço"><EditarServico /></EmJanela> },
          { path: 'recursos/novo', element: <EmJanela voltar="/catalogo?aba=recursos" rotulo="Nova sala ou equipamento"><EditarRecurso /></EmJanela> },
          // Alterar também é em janela, com as abas Dados e Horários.
          { path: 'servicos/:servicoId', element: <EmJanela voltar="/catalogo" rotulo="Alterar serviço"><EditarServico /></EmJanela> },
          { path: 'recursos/:recursoId', element: <EmJanela voltar="/catalogo?aba=recursos" rotulo="Alterar sala ou equipamento"><EditarRecurso /></EmJanela> },
          { path: 'produtos/novo', element: <EmJanela voltar="/catalogo?aba=produtos" rotulo="Novo produto"><EditarProduto /></EmJanela> },
          { path: 'produtos/:produtoId', element: <EmJanela voltar="/catalogo?aba=produtos" rotulo="Alterar produto"><EditarProduto /></EmJanela> },
        ],
      },
      {
        // Hospedagem e creche: diárias, turmas e baias, cada uma abrindo na janela.
        path: 'estadias',
        element: <ListaComJanela><HospedagemECreche /></ListaComJanela>,
        children: [
          { path: 'diarias/nova', element: <EmJanela voltar="/estadias" rotulo="Nova diária"><EditarServico lista="/estadias" diaria /></EmJanela> },
          { path: 'diarias/:servicoId', element: <EmJanela voltar="/estadias" rotulo="Alterar diária"><EditarServico lista="/estadias" diaria /></EmJanela> },
          {
            path: 'turmas/nova',
            element: <EmJanela voltar="/estadias?aba=turmas" rotulo="Nova turma"><EditarRecurso lista="/estadias?aba=turmas" caminho="/estadias/turmas" tipoFixo="TURMA" /></EmJanela>,
          },
          {
            path: 'turmas/:recursoId',
            element: <EmJanela voltar="/estadias?aba=turmas" rotulo="Turma da creche"><EditarRecurso lista="/estadias?aba=turmas" caminho="/estadias/turmas" tipoFixo="TURMA" /></EmJanela>,
          },
          {
            path: 'baias/nova',
            element: <EmJanela voltar="/estadias?aba=baias" rotulo="Nova baia ou quarto"><EditarRecurso lista="/estadias?aba=baias" caminho="/estadias/baias" tipoFixo="BAIA" /></EmJanela>,
          },
          {
            path: 'baias/:recursoId',
            element: <EmJanela voltar="/estadias?aba=baias" rotulo="Baia ou quarto"><EditarRecurso lista="/estadias?aba=baias" caminho="/estadias/baias" tipoFixo="BAIA" /></EmJanela>,
          },
        ],
      },
      {
        path: 'funcionarios',
        element: <ListaComJanela><Funcionarios /></ListaComJanela>,
        children: [{ path: 'convidar', element: <EmJanela voltar="/funcionarios" rotulo="Convidar funcionário"><ConvidarFuncionario /></EmJanela> }],
      },
      { path: 'perfis', element: <Perfis /> },
      {
        path: 'clientes',
        element: <ListaComJanela><Clientes /></ListaComJanela>,
        children: [
          { path: 'novo', element: <EmJanela voltar="/clientes" rotulo="Novo cliente"><NovoCliente /></EmJanela> },
          { path: ':clienteId', element: <EmJanela voltar="/clientes" rotulo="Alterar cliente"><EditarCliente /></EmJanela> },
        ],
      },
      { path: 'chat', element: <Chat /> },
      {
        path: 'pets',
        element: <ListaComJanela><PetsVinculados /></ListaComJanela>,
        children: [{ path: 'novo', element: <EmJanela voltar="/pets" rotulo="Cadastrar pet"><CadastrarPet /></EmJanela> }],
      },
      { path: 'pets/:petId', element: <PerfilPet /> },
      { path: 'indicadores', element: <Indicadores /> },
      { path: 'relatorios', element: <Relatorios /> },
      { path: 'pagamentos', element: <Pagamentos /> },
      { path: 'perfil-empresa', element: <PerfilEmpresa /> },
      { path: 'avaliacoes', element: <Avaliacoes /> },
      { path: 'plano', element: <Plano /> },
      { path: 'seguranca', element: <Configuracoes aba="seguranca" /> },
      { path: 'privacidade', element: <Configuracoes aba="privacidade" /> },
      { path: 'configuracoes', element: <Configuracoes /> },
      { path: 'suporte', element: <Suporte /> },
      { path: 'atividade', element: <Atividade /> },
      ...itensEmpresa
        .filter((item) => !['/', '/agenda', '/horarios', '/estadias', '/solicitacoes', '/vendas', '/catalogo', '/funcionarios', '/perfis', '/clientes', '/chat', '/pets', '/indicadores', '/relatorios', '/pagamentos', '/privacidade', '/avaliacoes', '/plano', '/seguranca', '/configuracoes', '/atividade'].includes(item.caminho))
        .map((item) => ({ path: item.caminho.slice(1), element: <EmConstrucao titulo={item.rotulo} /> })),
    ],
  },

  // Administração da plataforma (UX-01, seção 5): só administradores.
  {
    path: '/admin/entrar',
    element: (
      <Entrar tipos={['ADMINISTRADOR']} titulo="Administração do Jaguara" destino="/admin" rodape={false} />
    ),
  },
  {
    path: '/admin',
    element: (
      <RotaProtegida tipos={['ADMINISTRADOR']} entrar="/admin/entrar">
        <LayoutComMenu
          area="Administração"
          itens={itensAdmin}
          sairPara="/admin/entrar"
          configuracoes="/admin/configuracoes"
        />
      </RotaProtegida>
    ),
    children: [
      { index: true, element: <PainelAdmin /> },
      { path: 'logs', element: <Logs /> },
      {
        path: 'integracoes',
        element: <ListaComJanela><Integracoes /></ListaComJanela>,
        children: [
          { path: 'nova', element: <EmJanela voltar="/admin/integracoes" rotulo="Nova integração"><EditarIntegracao /></EmJanela> },
          { path: ':integracaoId', element: <EmJanela voltar="/admin/integracoes" rotulo="Alterar integração"><EditarIntegracao /></EmJanela> },
        ],
      },
      {
        path: 'webhooks',
        element: <ListaComJanela><Webhooks /></ListaComJanela>,
        children: [
          { path: 'novo', element: <EmJanela voltar="/admin/webhooks" rotulo="Novo webhook"><EditarWebhook /></EmJanela> },
          { path: ':webhookId', element: <EmJanela voltar="/admin/webhooks" rotulo="Alterar webhook"><EditarWebhook /></EmJanela> },
        ],
      },
      { path: 'usuarios', element: <Contas /> },
      { path: 'permissoes', element: <PermissoesGlobais /> },
      { path: 'chamados', element: <Chamados /> },
      { path: 'verificacoes', element: <Verificacoes /> },
      { path: 'receita', element: <Receita /> },
      { path: 'recebimentos', element: <RecebimentosJaguara /> },
      { path: 'configuracoes', element: <Configuracoes aba="seguranca" partes={['aparencia', 'seguranca']} /> },
      ...itensAdmin
        .filter(
          (item) => !['/admin', '/admin/logs', '/admin/integracoes', '/admin/webhooks', '/admin/usuarios', '/admin/permissoes', '/admin/chamados', '/admin/verificacoes', '/admin/receita', '/admin/recebimentos'].includes(item.caminho),
        )
        .map((item) => ({
          path: item.caminho.replace('/admin/', ''),
          element: <EmConstrucao titulo={item.rotulo} />,
        })),
    ],
  },

  // Páginas públicas também na Enterprise: /site (em desenvolvimento) e /e/{endereço}.
  ...rotasDoSite('/site'),

  // Catálogo dos componentes, só em desenvolvimento.
  ...(import.meta.env.DEV ? [{ path: '/componentes', element: <Componentes /> }] : []),

  // Endereço que não existe: página amigável em vez do erro padrão.
  { path: '*', element: <NaoEncontrada /> },
];

export const roteador = createBrowserRouter(
  rotas.map((r) => ({ ...r, errorElement: r.errorElement ?? <NaoEncontrada erro /> })),
);
