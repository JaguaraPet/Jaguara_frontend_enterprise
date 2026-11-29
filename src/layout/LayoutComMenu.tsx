import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { api } from '../api/cliente';
import { CHAVE_MENU_RECOLHIDO, sessao } from '../api/sessao';
import { useConta } from '../sessao/useConta';
import { useUsuario } from '../sessao/useUsuario';
import { BarraDemonstracao } from './BarraDemonstracao';
import { BotaoTema } from '../componentes/BotaoTema';
import { Icone } from '../componentes/Icone';
import type { NomeIcone } from '../componentes/icones';
import './layout.css';

export interface ItemMenu {
  /** Seção do menu em que o item aparece; itens sem grupo ficam no topo. */
  grupo?: string;
  rotulo: string;
  caminho: string;
  /** Permissão necessária para ver o item (RN20). Sem permissão, o item aparece para todos. */
  permissao?: string;
  /** Ícone ao lado do nome, para achar o item de relance. */
  icone?: NomeIcone;
  /** Outros endereços do mesmo item (as abas da tela): com eles abertos, o item fica marcado. */
  tambem?: string[];
  /**
   * Item da conta (perfil da empresa, plano, configurações, ajuda): no computador fica no menu que
   * abre pelo nome de quem está logado, no topo, e sai da barra lateral; no celular, onde o nome não
   * aparece, continua na gaveta do menu.
   */
  naConta?: boolean;
}

/** O item é o da tela aberta: o endereço dele (ou de uma das abas dele). */
const ehAtual = (item: ItemMenu, caminho: string) =>
  item.caminho === caminho || (item.tambem ?? []).some((c) => caminho === c || caminho.startsWith(`${c}/`));

interface Props {
  area: string;
  itens: ItemMenu[];
  sairPara: string;
  /** Conteúdo fixo acima de cada página, como os avisos em tempo real. */
  extras?: ReactNode;
  /** Página de configurações da área; sem ela, o topo mostra só o botão de aparência. */
  configuracoes?: string;
}

/**
 * Layout com menu lateral (UX-01, seções 4 e 5). Mostra só os itens liberados pelas permissões
 * do usuário. Em telas estreitas o menu vira um painel aberto pelo botão "Menu".
 */
export function LayoutComMenu({ area, itens, sairPara, extras, configuracoes }: Props) {
  const usuario = useUsuario();
  const conta = useConta();
  const navegar = useNavigate();
  const local = useLocation();
  // No celular o menu vale só para a tela em que foi aberto: qualquer troca de tela (um item, o
  // Voltar, as Configurações do topo, a marca ou o voltar do Android) já o encontra fechado.
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === local.key;
  const setAberto = (abrir: boolean) => setAbertoEm(abrir ? local.key : null);
  // Arrastar o menu para a esquerda fecha, como as gavetas dos apps.
  const [inicioDoToque, setInicioDoToque] = useState<{ x: number; y: number } | null>(null);
  const visiveis = itens.filter(
    (item) => !item.permissao || usuario?.permissoes.includes(item.permissao),
  );
  const grupos = [...new Set(visiveis.map((item) => item.grupo ?? ''))];
  const daConta = visiveis.filter((item) => item.naConta);
  // Menu da conta, aberto pelo nome no topo; fecha ao trocar de tela, com Esc ou com um clique fora.
  const [contaAbertaEm, setContaAbertaEm] = useState<string | null>(null);
  const contaAberta = contaAbertaEm === local.key;
  const menuConta = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!contaAberta) return;
    const fora = (e: MouseEvent) => {
      if (!menuConta.current?.contains(e.target as Node)) setContaAbertaEm(null);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContaAbertaEm(null);
    };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', tecla);
    };
  }, [contaAberta]);
  const [recolhidas, setRecolhidas] = useState<string[]>(lerRecolhidas);
  // Menu recolhido numa faixa de ícones (escolha guardada neste navegador); a tela fica no meio.
  const [estreito, setEstreito] = useState(lerEstreito);
  function alternarEstreito() {
    setEstreito((atual) => {
      const novo = !atual;
      try {
        localStorage.setItem(CHAVE_MENU_ESTREITO, novo ? '1' : '0');
      } catch {
        // Sem armazenamento: vale só nesta página.
      }
      return novo;
    });
  }
  const caminhoAtual = local.pathname;
  // Telas favoritas de cada pessoa (neste navegador): aparecem numa seção no topo do menu.
  const chaveFavoritos = `jaguara.menu.favoritos.${usuario?.id ?? ''}`;
  const [favoritos, setFavoritos] = useState<string[]>(() => lerLista(chaveFavoritos));
  useEffect(() => setFavoritos(lerLista(chaveFavoritos)), [chaveFavoritos]);
  const itensFavoritos = favoritos
    .map((caminho) => visiveis.find((item) => item.caminho === caminho))
    .filter((item): item is ItemMenu => !!item);

  function alternarFavorito(caminho: string) {
    setFavoritos((atuais) => {
      const novos = atuais.includes(caminho) ? atuais.filter((c) => c !== caminho) : [...atuais, caminho];
      try {
        localStorage.setItem(chaveFavoritos, JSON.stringify(novos));
      } catch {
        // Sem armazenamento: vale só nesta página.
      }
      return novos;
    });
  }

  const itemDoMenu = (item: ItemMenu, naSecaoFavoritos: boolean) => {
    const favorito = favoritos.includes(item.caminho);
    return (
      <li key={`${naSecaoFavoritos ? 'fav-' : ''}${item.caminho}`} className={favorito ? 'layout__item--favorito' : undefined}>
        <NavLink
          to={item.caminho}
          end
          className={({ isActive }) => (isActive || ehAtual(item, caminhoAtual) ? 'active' : undefined)}
          aria-current={ehAtual(item, caminhoAtual) ? 'page' : undefined}
          onClick={() => setAberto(false)}
          // Menu recolhido: o nome aparece na legenda do produto ao passar o mouse ou focar.
          data-dica={estreito ? item.rotulo : undefined}
        >
          {item.icone && <Icone nome={item.icone} tamanho={20} />}
          <span className="layout__item-rotulo">{item.rotulo}</span>
        </NavLink>
        <button
          type="button"
          className="layout__favoritar"
          aria-pressed={favorito}
          aria-label={favorito ? `Tirar ${item.rotulo} dos favoritos` : `Favoritar ${item.rotulo}`}
          title={favorito ? 'Tirar dos favoritos' : 'Favoritar (fica no topo do menu)'}
          onClick={() => alternarFavorito(item.caminho)}
        >
          <Icone nome={favorito ? 'star' : 'star-outline'} tamanho={16} />
        </button>
      </li>
    );
  };

  function alternarGrupo(grupo: string) {
    const novas = recolhidas.includes(grupo) ? recolhidas.filter((g) => g !== grupo) : [...recolhidas, grupo];
    setRecolhidas(novas);
    try {
      localStorage.setItem(CHAVE_MENU_RECOLHIDO, JSON.stringify(novas));
    } catch {
      // Sem armazenamento: vale só nesta página.
    }
  }
  const empresa = useNomeEmpresa(usuario?.empresaId ?? null);
  // O React Router guarda a posição no histórico (idx); acima de 0 há uma página anterior no sistema.
  const podeVoltar = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;

  // Esc fecha o menu aberto no celular.
  useEffect(() => {
    if (!aberto) return;
    const fechar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbertoEm(null);
    };
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [aberto]);

  return (
    <div className={`layout${estreito ? ' layout--estreito' : ''}`}>
      {/* Atalho de teclado: o primeiro Tab da página leva direto ao conteúdo, sem passar pelo menu. */}
      <a className="pular-conteudo" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className={`layout__topo${empresa?.logoUrl ? ' layout__topo--com-logo' : ''}`}>
        <button
          type="button"
          className="layout__abrir-menu"
          aria-expanded={aberto}
          aria-controls="menu-principal"
          aria-label={aberto ? 'Fechar o menu' : 'Menu'}
          onClick={() => setAberto(!aberto)}
        >
          <Icone nome={aberto ? 'close' : 'menu'} tamanho={22} />
        </button>
        {podeVoltar && (
          <button type="button" className="layout__voltar" onClick={() => void navegar(-1)} aria-label="Voltar para a página anterior" title="Voltar">
            <Icone nome="arrow-left" tamanho={20} />
          </button>
        )}
        {/* A marca volta para a primeira tela da área (o Hoje, na Enterprise). */}
        <Link className="layout__marca" to={visiveis[0]?.caminho ?? '/'} title="Ir para o início">
          Jaguara <span>{area}</span>
        </Link>
        {empresa && (
          <p className="layout__empresa">
            {empresa.logoUrl && <img className="layout__logo" src={empresa.logoUrl} alt="" />}
            <span className="layout__empresa-textos">
              <span className="layout__empresa-nome">{empresa.nome}</span>
              {/* No celular, a área (Enterprise) fica embaixo do nome, porque a marca vira só a pata. */}
              <span className="layout__empresa-area">{area}</span>
            </span>
          </p>
        )}
        <div className="layout__usuario">
          {daConta.length > 0 ? (
            <div className="layout__conta" ref={menuConta}>
              <button
                type="button"
                className="layout__pessoa"
                aria-haspopup="menu"
                aria-expanded={contaAberta}
                aria-controls="menu-conta"
                onClick={() => setContaAbertaEm(contaAberta ? null : local.key)}
              >
                {conta?.nome && <strong>{conta.nome}</strong>}
                <span>
                  {usuario?.perfil}
                  <Icone nome="chevron-down" tamanho={14} className={contaAberta ? 'layout__seta--aberta' : undefined} />
                </span>
              </button>
              {contaAberta && (
                <ul className="layout__conta-menu" id="menu-conta" role="menu" aria-label="Sua conta">
                  {conta?.email && (
                    <li role="none" className="layout__conta-email">
                      {conta.email}
                    </li>
                  )}
                  {configuracoes && (
                    <li role="none">
                      <Link role="menuitem" to={`${configuracoes}?aba=dados`}>
                        <Icone nome="account-outline" tamanho={20} />
                        Meus dados
                      </Link>
                    </li>
                  )}
                  {daConta.map((item) => (
                    <li role="none" key={item.caminho}>
                      <Link role="menuitem" to={item.caminho} aria-current={ehAtual(item, caminhoAtual) ? 'page' : undefined}>
                        {item.icone && <Icone nome={item.icone} tamanho={20} />}
                        {item.rotulo}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <Link className="layout__pessoa" to={configuracoes ? `${configuracoes}?aba=dados` : '#'} title={conta?.email}>
              {conta?.nome && <strong>{conta.nome}</strong>}
              <span>{usuario?.perfil}</span>
            </Link>
          )}
          {configuracoes ? (
            <Link className="botao-tema" to={configuracoes} aria-label="Configurações" title="Configurações">
              <Icone nome="cog-outline" tamanho={20} />
            </Link>
          ) : (
            <BotaoTema />
          )}
          <button
            type="button"
            className="layout__sair"
            aria-label="Sair"
            onClick={() => void sessao.sair().then(() => navegar(sairPara))}
          >
            <Icone nome="logout" tamanho={20} />
            <span className="layout__rotulo-sair">Sair</span>
          </button>
        </div>
      </header>
      <nav
        id="menu-principal"
        aria-label="Menu principal"
        className={`layout__menu${aberto ? ' layout__menu--aberto' : ''}`}
        onTouchStart={(e) => {
          const t = e.touches[0];
          setInicioDoToque(aberto && t ? { x: t.clientX, y: t.clientY } : null);
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0];
          if (!inicioDoToque || !t) return;
          const dx = t.clientX - inicioDoToque.x;
          const dy = t.clientY - inicioDoToque.y;
          setInicioDoToque(null);
          if (dx < -60 && Math.abs(dx) > Math.abs(dy) * 1.5) setAberto(false);
        }}
      >
        {itensFavoritos.length > 0 && (
          <div className="layout__grupo layout__grupo--favoritos">
            <p className="layout__grupo-titulo layout__grupo-titulo--fixo">
              <Icone nome="star" tamanho={14} />
              Favoritos
            </p>
            <ul aria-label="Favoritos">{itensFavoritos.map((item) => itemDoMenu(item, true))}</ul>
          </div>
        )}
        {/* Favoritos presos no topo e o botão de recolher preso no pé; só o meio rola. */}
        <div className="layout__menu-meio">
        {grupos.map((grupo) => {
          const doGrupo = visiveis.filter((item) => (item.grupo ?? '') === grupo);
          const temAtual = doGrupo.some((item) => ehAtual(item, caminhoAtual));
          const fechada = !!grupo && recolhidas.includes(grupo);
          // Seção fechada com a tela aberta dentro: fica só a tela aberta, para não se perder.
          const soAtual = fechada && temAtual;
          const recolhida = fechada && !temAtual;
          const itensDoGrupo = soAtual ? doGrupo.filter((item) => ehAtual(item, caminhoAtual)) : doGrupo;
          const idLista = `menu-grupo-${grupo.toLowerCase().replace(/\W+/g, '-')}`;
          return (
          <div
            key={grupo || 'topo'}
            className={`layout__grupo${recolhida ? ' layout__grupo--recolhida' : ''}${soAtual ? ' layout__grupo--so-atual' : ''}${
              doGrupo.every((item) => item.naConta) ? ' layout__grupo--so-celular' : ''
            }`}
          >
            {grupo && (
              <button
                type="button"
                className="layout__grupo-titulo"
                aria-expanded={!fechada}
                aria-controls={idLista}
                onClick={() => alternarGrupo(grupo)}
              >
                {grupo}
                <Icone nome="chevron-down" tamanho={16} />
              </button>
            )}
            {/* A seção abre e fecha deslizando (altura animada pelo grid); fechada, sai do Tab e do leitor de tela. */}
            <div
              className="layout__grupo-corpo"
              id={idLista}
              inert={recolhida && !estreito}
              aria-hidden={(recolhida && !estreito) || undefined}
            >
              <ul>{itensDoGrupo.map((item) => itemDoMenu(item, false))}</ul>
            </div>
          </div>
          );
        })}
        </div>
        <button
          type="button"
          className="layout__estreitar"
          aria-pressed={estreito}
          aria-label={estreito ? 'Abrir o menu' : 'Recolher o menu'}
          title={estreito ? 'Abrir o menu' : 'Recolher o menu (só ícones)'}
          onClick={alternarEstreito}
        >
          <Icone nome={estreito ? 'chevron-right' : 'chevron-left'} tamanho={20} />
          <span className="layout__item-rotulo">Recolher menu</span>
        </button>
      </nav>
      {aberto && (
        <button type="button" className="layout__veu" aria-label="Fechar o menu" tabIndex={-1} onClick={() => setAberto(false)} />
      )}
      <main className="layout__conteudo" id="conteudo" tabIndex={-1}>
        <BarraDemonstracao />
        {extras}
        <Outlet />
      </main>
    </div>
  );
}

/** Nome fantasia da empresa do usuário, para o topo mostrar de quem é o sistema. */
const CHAVE_MENU_ESTREITO = 'jaguara.menu.estreito';

function lerEstreito(): boolean {
  try {
    return localStorage.getItem(CHAVE_MENU_ESTREITO) === '1';
  } catch {
    return false;
  }
}

/** Seções que a pessoa recolheu neste login. */
function lerRecolhidas(): string[] {
  return lerLista(CHAVE_MENU_RECOLHIDO);
}

function lerLista(chave: string): string[] {
  try {
    const salvas: unknown = JSON.parse(localStorage.getItem(chave) ?? '[]');
    return Array.isArray(salvas) ? salvas.filter((g): g is string => typeof g === 'string') : [];
  } catch {
    return [];
  }
}

function useNomeEmpresa(empresaId: string | null): { nome: string; logoUrl?: string } | null {
  const [empresa, setEmpresa] = useState<{ nome: string; logoUrl?: string } | null>(null);
  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api
      .GET('/empresas/{empresaId}', { params: { path: { empresaId } } })
      .then(({ data }) => {
        if (ativo && data?.nomeFantasia) setEmpresa({ nome: data.nomeFantasia, logoUrl: data.logoUrl });
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [empresaId]);
  return empresa;
}
