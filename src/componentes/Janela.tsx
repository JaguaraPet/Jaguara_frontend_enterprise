import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Icone } from './Icone';

interface Props {
  aberto: boolean;
  /** Fechar pelo Esc, pelo fundo escurecido ou pelo X. */
  aoFechar: () => void;
  /** Título da janela; sem ele, vale o título da própria tela de dentro (o h1 dela). */
  titulo?: string;
  /** Nome para leitores de tela quando o título vem de dentro. */
  rotulo?: string;
  children: ReactNode;
}

/**
 * Janela grande por cima da página para cadastros (padrão de telas: todo "+ cadastrar" abre aqui,
 * mesmo com mais de uma etapa). A diferença para o Dialogo é o tamanho e que os botões ficam no
 * próprio formulário de dentro.
 */
export function Janela({ aberto, aoFechar, titulo, rotulo, children }: Props) {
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
      className="dialogo janela"
      aria-label={titulo ? undefined : rotulo}
      aria-labelledby={titulo ? 'janela-titulo' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onMouseDown={(e) => {
        // Clique no fundo escurecido (fora da caixa) fecha a janela.
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      {aberto && (
        <div className="janela__caixa">
          <button type="button" className="janela__fechar" aria-label="Fechar" onClick={aoFechar}>
            <Icone nome="close" tamanho={20} />
          </button>
          {titulo && (
            <h2 id="janela-titulo" className="dialogo__titulo janela__titulo">
              {titulo}
            </h2>
          )}
          {/* Só o conteúdo rola; o X fica parado e os botões do formulário ficam presos embaixo. */}
          <div className="janela__corpo">{children}</div>
        </div>
      )}
    </dialog>
  );
}
