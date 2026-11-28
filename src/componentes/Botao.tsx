import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import type { LinkProps } from 'react-router';
import { Icone } from './Icone';
import type { NomeIcone } from './icones';

type Variante = 'primaria' | 'secundaria' | 'perigo' | 'perigo-suave' | 'texto';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  carregando?: boolean;
  larguraTotal?: boolean;
  /** Ícone antes do texto. Sem ele, ações conhecidas ganham o ícone padrão; `null` tira. */
  icone?: NomeIcone | null;
}

/**
 * Ações que aparecem em todo o sistema com o mesmo desenho e a mesma cor (padrão de telas):
 * alterar sempre com lápis e fundo suave; excluir, remover e desligar sempre em vermelho, com
 * lixeira ou o botão de desligar. A palavra do começo do botão decide.
 */
const ACOES: { palavras: string[]; icone: NomeIcone; perigo: boolean }[] = [
  { palavras: ['alterar', 'editar'], icone: 'pencil-outline', perigo: false },
  { palavras: ['excluir', 'remover', 'apagar'], icone: 'delete-outline', perigo: true },
  { palavras: ['desligar', 'desconectar', 'desativar', 'revogar'], icone: 'power', perigo: true },
  { palavras: ['tirar'], icone: 'close', perigo: true },
  { palavras: ['baixar', 'exportar'], icone: 'download', perigo: false },
  { palavras: ['imprimir'], icone: 'printer-outline', perigo: false },
];

function textoDe(filhos: ReactNode): string {
  if (typeof filhos === 'string') return filhos;
  if (Array.isArray(filhos)) return filhos.map((f: ReactNode) => (typeof f === 'string' ? f : '')).join('');
  return '';
}

/** Ícone e variante padrão da ação, a partir do texto do botão. */
export function acaoPadrao(filhos: ReactNode, variante: Variante, icone: NomeIcone | null | undefined) {
  const primeira = textoDe(filhos).trim().split(/\s/)[0]?.toLowerCase() ?? '';
  const acao = ACOES.find((a) => a.palavras.includes(primeira));
  if (!acao) return { variante, icone: icone ?? null };
  // Na lista e nos cartões, a ação perigosa é vermelha suave; a confirmação final fica vermelha cheia.
  const final: Variante =
    acao.perigo && variante !== 'perigo' ? 'perigo-suave' : !acao.perigo && acao.icone === 'pencil-outline' && variante === 'secundaria' ? 'texto' : variante;
  // Quem já pôs um ícone no botão fica com o dele.
  const jaTemIcone = Array.isArray(filhos) && filhos.some((f: ReactNode) => typeof f === 'object' && f !== null);
  return { variante: final, icone: icone === undefined ? (jaTemIcone ? null : acao.icone) : icone };
}

function classes(variante: Variante, larguraTotal: boolean, className?: string) {
  return ['botao', `botao--${variante}`, larguraTotal && 'botao--largura-total', className].filter(Boolean).join(' ');
}

/** Botão do UX-02 com estados padrão, hover, foco visível, desabilitado e carregando. */
export function Botao({
  variante = 'primaria',
  carregando = false,
  larguraTotal = false,
  icone,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: Props) {
  const padrao = acaoPadrao(children, variante, icone);
  return (
    <button
      type={type}
      className={classes(padrao.variante, larguraTotal, className)}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      {...props}
    >
      {carregando ? (
        <span className="botao__spinner" aria-hidden="true" />
      ) : (
        padrao.icone && <Icone nome={padrao.icone} tamanho={18} />
      )}
      {children}
    </button>
  );
}

interface PropsLink extends LinkProps {
  variante?: Variante;
  icone?: NomeIcone | null;
}

/** Link com cara de botão (abre outra rota), com o mesmo ícone e cor padrão das ações. */
export function BotaoLink({ variante = 'texto', icone, className, children, ...props }: PropsLink) {
  const padrao = acaoPadrao(children as ReactNode, variante, icone);
  return (
    <Link className={classes(padrao.variante, false, className)} {...props}>
      {padrao.icone && <Icone nome={padrao.icone} tamanho={18} />}
      {children}
    </Link>
  );
}
