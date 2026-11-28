import type { ReactNode } from 'react';
import { Icone } from './Icone';

interface Props {
  etapas: readonly string[];
  atual: number;
  rotulo: string;
}

/**
 * Indicador de etapas de um formulário dividido em partes curtas: número de cada etapa, o
 * check nas feitas e a atual em destaque. O leitor de tela ouve "etapa atual" na de agora.
 */
export function IndicadorEtapas({ etapas, atual, rotulo }: Props) {
  return (
    <ol className="etapas" aria-label={rotulo}>
      {etapas.map((titulo, i) => (
        <li
          key={titulo}
          className={i < atual ? 'etapas__item etapas__item--feita' : i === atual ? 'etapas__item etapas__item--atual' : 'etapas__item'}
          aria-current={i === atual ? 'step' : undefined}
        >
          <span className="etapas__numero" aria-hidden="true">
            {i < atual ? <Icone nome="check" tamanho={16} /> : i + 1}
          </span>
          <span className="etapas__titulo">{titulo}</span>
        </li>
      ))}
    </ol>
  );
}

/** Voltar e Continuar de um formulário em etapas; na última, o botão de enviar fica no lugar. */
export function NavegacaoEtapas({
  atual,
  total,
  aoVoltar,
  aoContinuar,
  final,
}: {
  atual: number;
  total: number;
  aoVoltar: () => void;
  aoContinuar: () => void;
  final: ReactNode;
}) {
  return (
    <div className="etapas__navegacao">
      {atual > 0 && (
        <button type="button" className="botao botao--secundaria" onClick={aoVoltar}>
          <Icone nome="arrow-left" tamanho={18} />
          Voltar
        </button>
      )}
      {atual < total - 1 ? (
        <button type="button" className="botao botao--primaria" onClick={aoContinuar}>
          Continuar
          <Icone nome="chevron-right" tamanho={18} />
        </button>
      ) : (
        final
      )}
    </div>
  );
}
