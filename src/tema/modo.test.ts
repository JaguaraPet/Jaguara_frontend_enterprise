import { afterEach, describe, expect, it, vi } from 'vitest';
import { aplicarTema, escolherTema } from './modo';

const sistemaEscuro = () =>
  vi.stubGlobal('matchMedia', (consulta: string) => ({ matches: consulta.includes('dark'), addEventListener: () => {} }));

describe('Modo claro e escuro', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
    vi.unstubAllGlobals();
  });

  it('deve abrir o site público claro mesmo com o sistema no modo escuro', () => {
    sistemaEscuro();
    window.history.replaceState(null, '', '/site/empresas');
    aplicarTema();
    expect(document.documentElement.dataset.tema).toBe('claro');
  });

  it('deve guardar a escolha do modo escuro feita no botão do site', () => {
    window.history.replaceState(null, '', '/site');
    escolherTema('escuro');
    aplicarTema();
    expect(document.documentElement.dataset.tema).toBe('escuro');
  });

  it('deve manter a Enterprise seguindo o sistema até a pessoa escolher', () => {
    sistemaEscuro();
    window.history.replaceState(null, '', '/agenda');
    aplicarTema();
    expect(document.documentElement.dataset.tema).toBe('escuro');
  });
});
