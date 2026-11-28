import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { Janela } from '../componentes/Janela';

interface Props {
  /** Para onde fechar a janela leva. */
  voltar: string;
  rotulo: string;
  children: ReactNode;
}

/** Estado de navegação que só fecha a janela, sem recarregar a lista de trás. */
export const SEM_RECARREGAR = { semRecarregar: true } as const;

/**
 * Algo foi salvo dentro da janela (alterar um item, cadastrar e seguir nela): ao fechar, a lista
 * de trás busca os dados de novo, mesmo que o X não traga aviso.
 */
let houveMudanca = false;
export function marcarMudanca() {
  houveMudanca = true;
}

/** Voltou da janela trazendo algo (um aviso, um "recarregar"): a lista de trás busca os dados de novo. */
function trouxeAlgo(estado: unknown): boolean {
  if (!estado || typeof estado !== 'object') return false;
  const valores = estado as Record<string, unknown>;
  if (valores.semRecarregar) return false;
  return Object.values(valores).some((v) => v !== undefined && v !== null);
}

/**
 * A lista de uma rota que abre cadastros em janela. Ela continua montada enquanto a janela
 * (a rota filha, no Outlet) está aberta, então não pisca nem busca tudo de novo ao abrir. Só
 * remonta quando a janela fecha depois de salvar, para mostrar o item novo e o aviso.
 */
export function ListaComJanela({ children }: { children: ReactNode }) {
  const local = useLocation();
  const [versao, setVersao] = useState(0);
  const anterior = useRef(local.pathname);

  useEffect(() => {
    const deOnde = anterior.current;
    anterior.current = local.pathname;
    const voltouDaJanela = deOnde !== local.pathname && deOnde.startsWith(`${local.pathname.replace(/\/$/, '')}/`);
    if (voltouDaJanela && (houveMudanca || trouxeAlgo(local.state))) {
      houveMudanca = false;
      setVersao((v) => v + 1);
    }
  }, [local]);

  return (
    <>
      <Fragment key={versao}>{children}</Fragment>
      <Outlet />
    </>
  );
}

/**
 * Rota de cadastro aberta como janela por cima da lista (padrão de telas): o endereço continua
 * próprio (dá para recarregar ou mandar o link), mas a pessoa não sai da lista, que fica atrás.
 */
export function EmJanela({ voltar, rotulo, children }: Props) {
  const navegar = useNavigate();
  // Aberta de dentro de outro cadastro (o pet novo no meio do agendamento): o X volta para lá, com o rascunho.
  const origem = (useLocation().state as { voltar?: string; rascunho?: unknown } | null) ?? {};
  const fechar = () =>
    void navegar(origem.voltar ?? voltar, {
      state: origem.rascunho ? { rascunho: origem.rascunho, ...SEM_RECARREGAR } : SEM_RECARREGAR,
    });
  return (
    <Janela aberto rotulo={rotulo} aoFechar={fechar}>
      {children}
    </Janela>
  );
}
