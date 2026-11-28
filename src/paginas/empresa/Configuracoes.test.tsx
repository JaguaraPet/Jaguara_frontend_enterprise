import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { Configuracoes } from './Configuracoes';

describe('Configurações da Enterprise', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.movimento;
  });

  it('deve trocar a aparência para o modo escuro', async () => {
    render(
      <MemoryRouter>
        <Configuracoes />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Aparência' }));
    await userEvent.click(screen.getByRole('radio', { name: /Escuro/ }));
    expect(screen.getByRole('radio', { name: /Escuro/ })).toBeChecked();
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(localStorage.getItem('jaguara.tema')).toBe('escuro');
  });

  it('deve reduzir as animações quando a pessoa marca a opção', async () => {
    render(
      <MemoryRouter>
        <Configuracoes />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Aparência' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Reduzir as animações/ }));
    expect(document.documentElement.dataset.movimento).toBe('reduzido');
    expect(screen.getByRole('checkbox', { name: /Reduzir as animações/ })).toBeChecked();
  });
});
