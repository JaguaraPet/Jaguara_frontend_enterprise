/**
 * Tokens visuais da identidade Selvagem (UX-02), os mesmos do app do tutor. As paletas clara e
 * escura ficam em paletas.ts, igual ao app; o CSS usa as variáveis de variaveis.css.
 */
export { PALETAS, SUAVES } from './paletas';
export type { Cores, CoresSuaves, Modo } from './paletas';

export const fonte = {
  familia: 'Inter',
  familiaTitulo: 'Bricolage Grotesque',
  titulo1: { tamanho: 30, peso: '800', alturaLinha: 36 },
  titulo2: { tamanho: 21, peso: '800', alturaLinha: 28 },
  corpo: { tamanho: 16, peso: '400', alturaLinha: 24 },
  legenda: { tamanho: 14, peso: '400', alturaLinha: 20 },
} as const;

/** Espaçamento em múltiplos da base de 4 px. */
export const espaco = {
  base: 4,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const raio = { padrao: 10, cartao: 20 } as const;

/** Área mínima de toque (WCAG 2.5.8). */
export const alvoToqueMinimo = 44;
