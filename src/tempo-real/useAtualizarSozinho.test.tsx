import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ATUALIZAR_MS, useAtualizarSozinho } from './useAtualizarSozinho';

function Tela({ recarregar }: { recarregar: () => void }) {
  useAtualizarSozinho(recarregar);
  return null;
}

describe('Telas em dia sem F5', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('deve buscar de novo a cada 20 segundos e ao voltar para a aba', () => {
    vi.useFakeTimers();
    const recarregar = vi.fn();
    const { unmount } = render(<Tela recarregar={recarregar} />);
    act(() => vi.advanceTimersByTime(ATUALIZAR_MS));
    expect(recarregar).toHaveBeenCalledTimes(1);

    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(recarregar).toHaveBeenCalledTimes(2);

    unmount();
    act(() => vi.advanceTimersByTime(ATUALIZAR_MS * 3));
    expect(recarregar).toHaveBeenCalledTimes(2);
  });

  it('não deve buscar com a aba escondida', () => {
    vi.useFakeTimers();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const recarregar = vi.fn();
    render(<Tela recarregar={recarregar} />);
    act(() => vi.advanceTimersByTime(ATUALIZAR_MS * 2));
    expect(recarregar).not.toHaveBeenCalled();
  });
});
