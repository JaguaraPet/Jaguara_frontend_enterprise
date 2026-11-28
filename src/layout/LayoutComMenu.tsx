import { useEffect, useState } from 'react';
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
}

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
  const [aberto, setAberto] = useState(false);
  const visiveis = itens.filter(
    (item) => !item.permissao || usuario?.permissoes.includes(item.permissao),
  );
  const grupos = [...new Set(visiveis.map((item) => item.grupo ?? ''))];
  const [recolhidas, setRecolhidas] = useState<string[]>(lerRecolhidas);
  const caminhoAtual = useLocation().pathname;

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
  useLocation();
  const podeVoltar = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;

  // Esc fecha o menu aberto no celular.
  useEffect(() => {
    if (!aberto) return;
    const fechar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false);
    };
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [aberto]);

  return (
    <div className="layout">
      <header className={`layout__topo${empresa?.logoUrl ? ' layout__topo--com-logo' : ''}`}>
        <button
          type="button"
          className="layout__abrir-menu"
          aria-expanded={aberto}
          aria-controls="menu-principal"
          aria-label="Menu"
          onClick={() => setAberto((a) => !a)}
        >
          <Icone nome="menu" tamanho={22} />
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
          <Link className="layout__pessoa" to={configuracoes ? `${configuracoes}?aba=dados` : '#'} title={conta?.email}>
            {conta?.nome && <strong>{conta.nome}</strong>}
            <span>{usuario?.perfil}</span>
          </Link>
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
      >
        {grupos.map((grupo) => {
          const doGrupo = visiveis.filter((item) => (item.grupo ?? '') === grupo);
          // A seção da tela aberta nunca fica escondida.
          const temAtual = doGrupo.some((item) => item.caminho === caminhoAtual);
          const recolhida = !!grupo && recolhidas.includes(grupo) && !temAtual;
          const idLista = `menu-grupo-${grupo.toLowerCase().replace(/\W+/g, '-')}`;
          return (
          <div key={grupo || 'topo'} className={`layout__grupo${recolhida ? ' layout__grupo--recolhida' : ''}`}>
            {grupo && (
              <button
                type="button"
                className="layout__grupo-titulo"
                aria-expanded={!recolhida}
                aria-controls={idLista}
                onClick={() => alternarGrupo(grupo)}
              >
                {grupo}
                <Icone nome="chevron-down" tamanho={16} />
              </button>
            )}
            <ul id={idLista} hidden={recolhida}>
              {doGrupo
                .map((item) => (
                  <li key={item.caminho}>
                    <NavLink to={item.caminho} end onClick={() => setAberto(false)}>
                      {item.icone && <Icone nome={item.icone} tamanho={20} />}
                      {item.rotulo}
                    </NavLink>
                  </li>
                ))}
            </ul>
          </div>
          );
        })}
      </nav>
      {aberto && (
        <button type="button" className="layout__veu" aria-label="Fechar o menu" tabIndex={-1} onClick={() => setAberto(false)} />
      )}
      <main className="layout__conteudo">
        <BarraDemonstracao />
        {extras}
        <Outlet />
      </main>
    </div>
  );
}

/** Nome fantasia da empresa do usuário, para o topo mostrar de quem é o sistema. */
/** Seções que a pessoa recolheu neste login. */
function lerRecolhidas(): string[] {
  try {
    const salvas: unknown = JSON.parse(localStorage.getItem(CHAVE_MENU_RECOLHIDO) ?? '[]');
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
