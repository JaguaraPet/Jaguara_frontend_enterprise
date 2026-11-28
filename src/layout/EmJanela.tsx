import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Janela } from '../componentes/Janela';

interface Props {
  /** A lista que fica atrás da janela (a tela de onde o cadastro foi aberto). */
  fundo: ReactNode;
  /** Para onde fechar a janela leva. */
  voltar: string;
  rotulo: string;
  children: ReactNode;
}

/**
 * Rota de cadastro aberta como janela por cima da lista (padrão de telas): o endereço continua
 * próprio (dá para recarregar ou mandar o link), mas a pessoa não sai da lista.
 */
export function EmJanela({ fundo, voltar, rotulo, children }: Props) {
  const navegar = useNavigate();
  // Aberta de dentro de outro cadastro (o pet novo no meio do agendamento): o X volta para lá, com o rascunho.
  const origem = (useLocation().state as { voltar?: string; rascunho?: unknown } | null) ?? {};
  const fechar = () =>
    void navegar(origem.voltar ?? voltar, origem.rascunho ? { state: { rascunho: origem.rascunho } } : undefined);
  return (
    <>
      {fundo}
      <Janela aberto rotulo={rotulo} aoFechar={fechar}>
        {children}
      </Janela>
    </>
  );
}
