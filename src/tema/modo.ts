import { useSyncExternalStore } from 'react';

/** Escolha de aparência: seguir o sistema (padrão), claro ou escuro. */
export type PreferenciaTema = 'sistema' | 'claro' | 'escuro';

const CHAVE = 'jaguara.tema';
const ORDEM: PreferenciaTema[] = ['sistema', 'claro', 'escuro'];
const ouvintes = new Set<() => void>();

/**
 * O site público (jaguarapet.com.br, ou /site em desenvolvimento) abre claro mesmo com o celular no
 * modo escuro; o escuro fica no botão do topo. A Enterprise segue o sistema até a pessoa escolher.
 */
function ehSitePublico(): boolean {
  const { hostname, pathname } = window.location;
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(hostname)) return pathname === '/site' || pathname.startsWith('/site/');
  return !hostname.startsWith('app.') && !hostname.startsWith('tutor.');
}

function lerPreferencia(): PreferenciaTema {
  const padrao: PreferenciaTema = ehSitePublico() ? 'claro' : 'sistema';
  try {
    const salva = localStorage.getItem(CHAVE);
    return ORDEM.includes(salva as PreferenciaTema) ? (salva as PreferenciaTema) : padrao;
  } catch {
    return padrao;
  }
}

const sistemaEscuro = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;

/**
 * Liga ou desliga o modo escuro no <html>. O index.html faz o mesmo antes do React carregar,
 * para a página não piscar clara.
 */
export function aplicarTema(preferencia = lerPreferencia()): void {
  const escuro = temaEscuroAgora(preferencia);
  document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
}

export function escolherTema(preferencia: PreferenciaTema): void {
  try {
    localStorage.setItem(CHAVE, preferencia);
  } catch {
    // Sem armazenamento (janela anônima): vale só até recarregar.
  }
  aplicarTema(preferencia);
  ouvintes.forEach((o) => o());
}

/** O modo que está na tela agora, já resolvendo "igual ao sistema". */
export const temaEscuroAgora = (preferencia: PreferenciaTema): boolean =>
  preferencia === 'escuro' || (preferencia === 'sistema' && sistemaEscuro());

/** A próxima opção do botão de aparência: sistema, claro, escuro e de volta. */
export const proximaPreferencia = (p: PreferenciaTema): PreferenciaTema =>
  ORDEM[(ORDEM.indexOf(p) + 1) % ORDEM.length];

export function usePreferenciaTema(): PreferenciaTema {
  return useSyncExternalStore((ouvinte) => {
    ouvintes.add(ouvinte);
    return () => ouvintes.delete(ouvinte);
  }, lerPreferencia);
}

/** Acompanha a troca de modo do sistema enquanto a preferência for "sistema". */
export function observarTemaDoSistema(): void {
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => aplicarTema());
}

const CHAVE_MOVIMENTO = 'jaguara.movimento';

function lerMovimentoReduzido(): boolean {
  try {
    return localStorage.getItem(CHAVE_MOVIMENTO) === 'reduzido';
  } catch {
    return false;
  }
}

/** Liga a preferência "reduzir as animações" no <html>; o CSS desliga deslizes e transições. */
export function aplicarMovimento(reduzido = lerMovimentoReduzido()): void {
  if (reduzido) document.documentElement.dataset.movimento = 'reduzido';
  else delete document.documentElement.dataset.movimento;
}

export function escolherMovimento(reduzido: boolean): void {
  try {
    if (reduzido) localStorage.setItem(CHAVE_MOVIMENTO, 'reduzido');
    else localStorage.removeItem(CHAVE_MOVIMENTO);
  } catch {
    // Sem armazenamento: vale só até recarregar.
  }
  aplicarMovimento(reduzido);
  ouvintes.forEach((o) => o());
}

export function useMovimentoReduzido(): boolean {
  return useSyncExternalStore((ouvinte) => {
    ouvintes.add(ouvinte);
    return () => ouvintes.delete(ouvinte);
  }, lerMovimentoReduzido);
}

/**
 * Tamanho da interface: um tamanho fixo (100% por padrão, escolha do Ricardo em 25/11) ou o
 * automático, que cresce em monitores grandes.
 */
export type PreferenciaEscala = 'auto' | '80' | '90' | '100' | '110' | '125' | '150';

const CHAVE_ESCALA = 'jaguara.escala';
const ESCALAS: PreferenciaEscala[] = ['auto', '80', '90', '100', '110', '125', '150'];
const ESCALA_PADRAO: PreferenciaEscala = '100';

function lerEscala(): PreferenciaEscala {
  try {
    const salva = localStorage.getItem(CHAVE_ESCALA);
    return ESCALAS.includes(salva as PreferenciaEscala) ? (salva as PreferenciaEscala) : ESCALA_PADRAO;
  } catch {
    return ESCALA_PADRAO;
  }
}

/**
 * No automático, a tela cresce junto com a largura a partir de 1600 px, até 140%: num monitor 2.5K a
 * Enterprise deixa de ficar pequena no meio de muito espaço vazio. Arredonda de 5 em 5%.
 */
export function escalaAutomatica(largura: number): number {
  const fator = Math.min(1.4, Math.max(1, largura / 1600));
  return Math.round(fator * 20) / 20;
}

/** O zoom que vale agora para a preferência, em fator (1 = 100%). */
export function fatorDaEscala(preferencia: PreferenciaEscala, largura = window.innerWidth): number {
  if (ehSitePublico()) return 1;
  return preferencia === 'auto' ? escalaAutomatica(largura) : Number(preferencia) / 100;
}

/**
 * Aplica o zoom no <html>. A variável --zoom deixa as alturas de tela cheia (100vh) certas, porque o
 * zoom também aumenta as medidas da janela.
 */
export function aplicarEscala(preferencia = lerEscala()): void {
  const fator = fatorDaEscala(preferencia);
  const raiz = document.documentElement;
  raiz.style.zoom = fator === 1 ? '' : String(fator);
  raiz.style.setProperty('--zoom', String(fator));
}

export function escolherEscala(preferencia: PreferenciaEscala): void {
  try {
    if (preferencia === ESCALA_PADRAO) localStorage.removeItem(CHAVE_ESCALA);
    else localStorage.setItem(CHAVE_ESCALA, preferencia);
  } catch {
    // Sem armazenamento: vale só até recarregar.
  }
  aplicarEscala(preferencia);
  ouvintes.forEach((o) => o());
}

export function usePreferenciaEscala(): PreferenciaEscala {
  return useSyncExternalStore((ouvinte) => {
    ouvintes.add(ouvinte);
    return () => ouvintes.delete(ouvinte);
  }, lerEscala);
}

/** No automático, refaz a conta quando a janela muda de tamanho. */
export function observarEscala(): void {
  window.addEventListener('resize', () => {
    if (lerEscala() === 'auto') aplicarEscala('auto');
  });
}
