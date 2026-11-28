import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sessao } from '../api/sessao';
import type { Usuario } from '../api/sessao';
import { RotaProtegida } from '../sessao/RotaProtegida';
import { LayoutComMenu } from './LayoutComMenu';

const itens = [
  { rotulo: 'Painel', caminho: '/admin' },
  { rotulo: 'Monitoramento e logs', caminho: '/admin/logs', permissao: 'admin:auditoria' },
  { rotulo: 'Webhooks', caminho: '/admin/webhooks', permissao: 'admin:integracoes' },
];

function logado(usuario: Usuario | null) {
  vi.spyOn(sessao, 'usuario', 'get').mockReturnValue(usuario);
}

function abrir(lista: typeof itens & { grupo?: string }[] = itens) {
  const roteador = createMemoryRouter(
    [
      { path: '/admin/entrar', element: <p>Tela de login</p> },
      {
        path: '/admin',
        element: (
          <RotaProtegida tipos={['ADMINISTRADOR']} entrar="/admin/entrar">
            <LayoutComMenu area="Administração" itens={lista} sairPara="/admin/entrar" />
          </RotaProtegida>
        ),
        children: [
          { index: true, element: <p>Conteúdo do painel</p> },
          { path: 'configuracoes', element: <p>Tela de configurações</p> },
        ],
      },
    ],
    { initialEntries: ['/admin'] },
  );
  render(<RouterProvider router={roteador} />);
  return roteador;
}

describe('Área de administração', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('deve mandar para o login quando não há sessão', () => {
    logado(null);
    abrir();
    expect(screen.getByText('Tela de login')).toBeInTheDocument();
  });

  it('deve negar a área para quem não é administrador', () => {
    logado({ id: 'u1', tipo: 'EMPRESA', perfil: 'Empresa', empresaId: 'u1', permissoes: ['admin:auditoria'] });
    abrir();
    expect(screen.getByText('Tela de login')).toBeInTheDocument();
  });

  it('deve mostrar só os itens do menu liberados pelas permissões', () => {
    logado({ id: 'a1', tipo: 'ADMINISTRADOR', perfil: 'Administrador', empresaId: null, permissoes: ['admin:auditoria'] });
    abrir();
    const menu = screen.getByRole('navigation', { name: 'Menu principal' });
    expect(menu).toHaveTextContent('Painel');
    expect(menu).toHaveTextContent('Monitoramento e logs');
    expect(menu).not.toHaveTextContent('Webhooks');
    expect(screen.getByText('Conteúdo do painel')).toBeInTheDocument();
  });

  it('deve favoritar uma tela e mostrá-la na seção Favoritos do topo do menu', async () => {
    logado({ id: 'a2', tipo: 'ADMINISTRADOR', perfil: 'Administrador', empresaId: null, permissoes: ['admin:integracoes'] });
    localStorage.removeItem('jaguara.menu.favoritos.a2');
    abrir();
    expect(screen.queryByRole('list', { name: 'Favoritos' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Favoritar Webhooks' }));
    const favoritos = screen.getByRole('list', { name: 'Favoritos' });
    expect(within(favoritos).getByRole('link', { name: 'Webhooks' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('jaguara.menu.favoritos.a2') ?? '[]')).toEqual(['/admin/webhooks']);
    await userEvent.click(within(favoritos).getByRole('button', { name: 'Tirar Webhooks dos favoritos' }));
    expect(screen.queryByRole('list', { name: 'Favoritos' })).not.toBeInTheDocument();
  });

  it('deve fechar o menu do celular pelo X e a cada troca de tela, mesmo fora dos itens', async () => {
    logado({ id: 'a4', tipo: 'ADMINISTRADOR', perfil: 'Administrador', empresaId: null, permissoes: [] });
    const roteador = abrir();
    // O botão só aparece no celular (o CSS o esconde no computador), por isso a busca pelo rótulo.
    const menu = screen.getByRole('navigation', { name: 'Menu principal' });
    await userEvent.click(screen.getByLabelText('Menu', { selector: 'button' }));
    expect(menu).toHaveClass('layout__menu--aberto');
    await userEvent.click(screen.getByLabelText('Fechar o menu', { selector: '.layout__abrir-menu' }));
    expect(menu).not.toHaveClass('layout__menu--aberto');
    await userEvent.click(screen.getByLabelText('Menu', { selector: 'button' }));
    // Uma troca de tela que não passa pelo menu (Configurações do topo, Voltar, voltar do celular).
    await roteador.navigate('/admin/configuracoes');
    expect(await screen.findByText('Tela de configurações')).toBeInTheDocument();
    expect(menu).not.toHaveClass('layout__menu--aberto');
    expect(screen.getByLabelText('Menu', { selector: 'button' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('deve fechar a seção da tela aberta deixando só ela à vista', async () => {
    logado({ id: 'a3', tipo: 'ADMINISTRADOR', perfil: 'Administrador', empresaId: null, permissoes: ['admin:auditoria'] });
    localStorage.removeItem('jaguara.menu.recolhido');
    abrir(itens.map((i) => ({ ...i, grupo: 'Operação' })));
    const menu = screen.getByRole('navigation', { name: 'Menu principal' });
    const secao = within(menu).getByRole('button', { name: 'Operação' });
    expect(within(menu).getByRole('link', { name: 'Monitoramento e logs' })).toBeInTheDocument();
    await userEvent.click(secao);
    expect(secao).toHaveAttribute('aria-expanded', 'false');
    expect(within(menu).getByRole('link', { name: 'Painel' })).toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: 'Monitoramento e logs' })).not.toBeInTheDocument();
    await userEvent.click(secao);
    expect(within(menu).getByRole('link', { name: 'Monitoramento e logs' })).toBeInTheDocument();
  });
});
