import { useLayoutEffect, useRef, useState } from 'react';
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
 * esquerda e direita trocam de aba, e só a aba ativa entra no Tab do teclado. A pílula amarela
 * desliza da aba antiga para a nova (o conteúdo da aba entra com o "surgir", no CSS).
 */
export function Abas<Chave extends string>({ abas, ativa, aoMudar, rotulo, id }: Props<Chave>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const lista = useRef<HTMLDivElement | null>(null);
  const [pilula, setPilula] = useState<{ left: number; width: number; anima: boolean } | null>(null);
  const indice = abas.findIndex((a) => a.chave === ativa);

  // Mede a aba ativa para pôr a pílula embaixo dela; na primeira vez não anima (não vem do canto).
  useLayoutEffect(() => {
    function medir(anima: boolean) {
      const aba = refs.current[indice];
      if (!aba) return;
      setPilula((atual) => ({ left: aba.offsetLeft, width: aba.offsetWidth, anima: anima && atual !== null }));
    }
    medir(true);
    // Mede de novo quando as abas mudam de tamanho (janela redimensionada, ou abas numa janela
    // de cadastro que acabou de abrir).
    if (typeof ResizeObserver === 'undefined' || !lista.current) return;
    const observador = new ResizeObserver(() => medir(false));
    observador.observe(lista.current);
    return () => observador.disconnect();
  }, [indice, abas.length]);

  function teclar(e: KeyboardEvent, i: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const proxima = (i + (e.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length;
    aoMudar(abas[proxima].chave);
    refs.current[proxima]?.focus();
  }

  return (
    <div className={`abas${pilula && pilula.width > 0 ? ' abas--com-pilula' : ''}`} role="tablist" aria-label={rotulo} ref={lista}>
      {pilula && pilula.width > 0 && (
        <span
          className={`abas__pilula${pilula.anima ? ' abas__pilula--anima' : ''}`}
          aria-hidden="true"
          style={{ transform: `translateX(${pilula.left}px)`, width: pilula.width }}
        />
      )}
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
