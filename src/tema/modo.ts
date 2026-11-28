import { useSyncExternalStore } from 'react';

/** Escolha de aparência: seguir o sistema (padrão), claro ou escuro. */
export type PreferenciaTema = 'sistema' | 'claro' | 'escuro';

const CHAVE = 'jaguara.tema';
const ORDEM: PreferenciaTema[] = ['sistema', 'claro', 'escuro'];
const ouvintes = new Set<() => void>();

function lerPreferencia(): PreferenciaTema {
  try {
    const salva = localStorage.getItem(CHAVE);
    return ORDEM.includes(salva as PreferenciaTema) ? (salva as PreferenciaTema) : 'sistema';
  } catch {
    return 'sistema';
  }
}

const sistemaEscuro = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;

/**
 * Liga ou desliga o modo escuro no <html>. O index.html faz o mesmo antes do React carregar,
 * para a página não piscar clara.
 */
export function aplicarTema(preferencia = lerPreferencia()): void {
  const escuro = preferencia === 'escuro' || (preferencia === 'sistema' && sistemaEscuro());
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
