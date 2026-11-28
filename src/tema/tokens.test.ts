import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PALETAS, SUAVES, espaco, raio } from './tokens';

const css = readFileSync(join(__dirname, 'variaveis.css'), 'utf8');

const blocoClaro = /:root \{([\s\S]*?)\n\}/.exec(css)![1];
const blocoEscuro = /:root\[data-tema='escuro'\] \{([\s\S]*?)\n\}/.exec(css)![1];

function variavel(nome: string, bloco = blocoClaro): string | undefined {
  return new RegExp(`--${nome}:\\s*([^;]+);`).exec(bloco)?.[1].trim().toLowerCase();
}

const kebab = (s: string) => s.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`);

describe('variaveis.css', () => {
  it.each([
    ['claro', blocoClaro],
    ['escuro', blocoEscuro],
  ] as const)('deve ter as mesmas cores de paletas.ts no modo %s', (modo, bloco) => {
    for (const [nome, valor] of Object.entries(PALETAS[modo])) {
      expect(variavel(`cor-${kebab(nome)}`, bloco)).toBe(valor.toLowerCase());
    }
    for (const [nome, valor] of Object.entries(SUAVES[modo])) {
      expect(variavel(`cor-suave-${nome}`, bloco)).toBe(valor.toLowerCase());
    }
  });

  it('deve ter o mesmo espaçamento e raio de tokens.ts', () => {
    for (const nome of ['xs', 'sm', 'md', 'lg', 'xl', 'xxl'] as const) {
      expect(variavel(`espaco-${nome}`)).toBe(`${espaco[nome]}px`);
    }
    expect(variavel('raio-padrao')).toBe(`${raio.padrao}px`);
  });
});
