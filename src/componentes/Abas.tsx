import { useRef } from 'react';
import type { KeyboardEvent } from 'react';

interface Props<Chave extends string> {
  abas: readonly { chave: Chave; rotulo: string }[];
  ativa: Chave;
  aoMudar: (chave: Chave) => void;
  rotulo: string;
  /** Prefixo dos ids, para ligar cada aba ao seu painel (aria-controls). */
  id: string;
}

/**
 * Abas em pílula para dividir uma página longa. Seguem o padrão de abas do WAI-ARIA: setas
 * esquerda e direita trocam de aba, e só a aba ativa entra no Tab do teclado.
 */
export function Abas<Chave extends string>({ abas, ativa, aoMudar, rotulo, id }: Props<Chave>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function teclar(e: KeyboardEvent, i: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const proxima = (i + (e.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length;
    aoMudar(abas[proxima].chave);
    refs.current[proxima]?.focus();
  }

  return (
    <div className="abas" role="tablist" aria-label={rotulo}>
      {abas.map((a, i) => (
        <button
          key={a.chave}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={`${id}-aba-${a.chave}`}
          aria-selected={a.chave === ativa}
          aria-controls={`${id}-painel`}
          tabIndex={a.chave === ativa ? 0 : -1}
          className="abas__aba"
          onClick={() => aoMudar(a.chave)}
          onKeyDown={(e) => teclar(e, i)}
        >
          {a.rotulo}
        </button>
      ))}
    </div>
  );
}
