import { escolherTema, proximaPreferencia, usePreferenciaTema } from '../tema/modo';
import type { PreferenciaTema } from '../tema/modo';
import { Icone } from './Icone';
import type { NomeIcone } from './icones';

const VISUAL: Record<PreferenciaTema, { icone: NomeIcone; rotulo: string }> = {
  sistema: { icone: 'theme-light-dark', rotulo: 'igual ao sistema' },
  claro: { icone: 'white-balance-sunny', rotulo: 'claro' },
  escuro: { icone: 'weather-night', rotulo: 'escuro' },
};

/** Botão de aparência: alterna entre seguir o sistema, claro e escuro. */
export function BotaoTema({ className = 'botao-tema' }: { className?: string }) {
  const atual = usePreferenciaTema();
  const proxima = proximaPreferencia(atual);
  return (
    <button
      type="button"
      className={className}
      onClick={() => escolherTema(proxima)}
      aria-label={`Aparência: ${VISUAL[atual].rotulo}. Mudar para ${VISUAL[proxima].rotulo}`}
      title={`Aparência: ${VISUAL[atual].rotulo}`}
    >
      <Icone nome={VISUAL[atual].icone} tamanho={20} />
    </button>
  );
}
