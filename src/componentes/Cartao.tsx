import { useId } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';

interface Props extends HTMLAttributes<HTMLElement> {
  titulo?: string;
  subtitulo?: string;
  /** Botão no canto do título (ex.: "Ver tudo"): fica na mesma linha e desce se faltar espaço. */
  acao?: ReactNode;
  children?: ReactNode;
}

/** Cartão sobre a cor de superfície do UX-02, para agrupar informações. */
export function Cartao({ titulo, subtitulo, acao, children, className, ...props }: Props) {
  const idTitulo = useId();
  const cabecalho = titulo && (
    <h2 id={idTitulo} className="cartao__titulo">
      {titulo}
    </h2>
  );
  return (
    <section
      className={['cartao', className].filter(Boolean).join(' ')}
      aria-labelledby={titulo ? idTitulo : undefined}
      {...props}
    >
      {acao ? (
        <div className="cartao__cabeca">
          {cabecalho}
          {acao}
        </div>
      ) : (
        cabecalho
      )}
      {subtitulo && <p className="cartao__subtitulo">{subtitulo}</p>}
      {children}
    </section>
  );
}
