import { ICONES } from './icones';
import type { NomeIcone } from './icones';

interface Props {
  nome: NomeIcone;
  /** Tamanho em px; sem ele, acompanha a fonte (1em). */
  tamanho?: number;
  className?: string;
}

/**
 * Ícone vetorial, no lugar de emoji: o mesmo desenho em todo sistema e a mesma família do app.
 * Usa a cor do texto em volta e é decorativo; o texto ao lado diz o que ele significa.
 */
export function Icone({ nome, tamanho, className }: Props) {
  const lado = tamanho ?? '1em';
  return (
    <svg
      className={['icone', className].filter(Boolean).join(' ')}
      viewBox="0 0 24 24"
      width={lado}
      height={lado}
      aria-hidden="true"
      focusable="false"
    >
      <path fill="currentColor" d={ICONES[nome]} />
    </svg>
  );
}
