import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Campo } from './Campo';

describe('Campo', () => {
  afterEach(cleanup);

  it('deve pôr a lupa e o tipo de busca quando o rótulo começa com "Buscar"', () => {
    const { container } = render(<Campo rotulo="Buscar por pet, raça ou tutor" />);
    expect(screen.getByRole('searchbox', { name: 'Buscar por pet, raça ou tutor' })).toBeInTheDocument();
    expect(container.querySelector('.campo__lupa')).not.toBeNull();
  });

  it('deve manter o campo comum sem lupa', () => {
    const { container } = render(<Campo rotulo="Nome" />);
    expect(screen.getByRole('textbox', { name: 'Nome' })).toBeInTheDocument();
    expect(container.querySelector('.campo__lupa')).toBeNull();
  });
});
