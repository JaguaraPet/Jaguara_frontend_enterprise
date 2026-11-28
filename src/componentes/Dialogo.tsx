import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface Props {
  aberto: boolean;
  titulo: string;
  /** Fechar pelo Esc, pelo fundo ou pelo botão de cancelar. */
  aoFechar: () => void;
  children?: ReactNode;
  /** Botões no rodapé, da ação principal para a secundária. */
  acoes: ReactNode;
}

/**
 * Janela por cima da página para ações curtas (padrão de telas: confirmar, excluir, uma escolha
 * ou poucos campos). Usa o <dialog> do navegador, que prende o foco e fecha no Esc.
 */
export function Dialogo({ aberto, titulo, aoFechar, children, acoes }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (aberto && !dialogo.open) {
      if (typeof dialogo.showModal === 'function') dialogo.showModal();
      else dialogo.setAttribute('open', '');
    }
    if (!aberto && dialogo.open) {
      if (typeof dialogo.close === 'function') dialogo.close();
      else dialogo.removeAttribute('open');
    }
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      className="dialogo"
      aria-labelledby="dialogo-titulo"
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onClick={(e) => {
        // Clique no fundo escurecido (fora da caixa) fecha a janela.
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      {aberto && (
        <div className="dialogo__caixa">
          <h2 id="dialogo-titulo" className="dialogo__titulo">
            {titulo}
          </h2>
          {children}
          <div className="dialogo__acoes">{acoes}</div>
        </div>
      )}
    </dialog>
  );
}
