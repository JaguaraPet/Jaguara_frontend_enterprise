import { afterEach, describe, expect, it, vi } from 'vitest';
import { aplicarEscala, aplicarTema, escolherEscala, escolherTema } from './modo';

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

describe('Tamanho da tela', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.style.zoom = '';
  });

  it('deve abrir em 100% e só mudar quando a pessoa escolhe (80% e automático incluídos)', () => {
    vi.stubGlobal('innerWidth', 2560);
    window.history.replaceState(null, '', '/agenda');
    aplicarEscala();
    expect(document.documentElement.style.getPropertyValue('--zoom')).toBe('1');
    escolherEscala('80');
    expect(localStorage.getItem('jaguara.escala')).toBe('80');
    expect(document.documentElement.style.getPropertyValue('--zoom')).toBe('0.8');
    escolherEscala('auto');
    expect(document.documentElement.style.getPropertyValue('--zoom')).toBe('1.4');
    escolherEscala('100');
    expect(localStorage.getItem('jaguara.escala')).toBeNull();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });
});
