import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FotoOuArquivo } from './FotoOuArquivo';

function Exemplo() {
  const [arquivo, setArquivo] = useState<File | null>(null);
  return <FotoOuArquivo rotulo="Comprovante" aceitos={['image/jpeg', 'application/pdf']} arquivo={arquivo} aoMudar={setArquivo} />;
}

describe('Comprovante por foto ou arquivo', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('deve escolher um arquivo, mostrar o nome e deixar tirar', async () => {
    render(<Exemplo />);
    expect(screen.getByRole('button', { name: 'Usar a câmera' })).toBeInTheDocument();
    await userEvent.upload(screen.getByLabelText('Comprovante: escolher arquivo'), new File(['%PDF'], 'recibo.pdf', { type: 'application/pdf' }));
    expect(screen.getByText('recibo.pdf')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tirar' }));
    expect(screen.queryByText('recibo.pdf')).not.toBeInTheDocument();
  });

  it('deve abrir a câmera do aparelho no celular e avisar quando a webcam não abre', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    render(<Exemplo />);
    const camera = screen.getByLabelText('Comprovante: foto pela câmera');
    expect(camera).toHaveAttribute('capture', 'environment');
    const clique = vi.spyOn(camera, 'click');
    await userEvent.click(screen.getByRole('button', { name: 'Usar a câmera' }));
    expect(clique).toHaveBeenCalled();
    cleanup();

    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockRejectedValue(new Error('negado')) },
    });
    render(<Exemplo />);
    await userEvent.click(screen.getByRole('button', { name: 'Usar a câmera' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível abrir a câmera');
  });
});
