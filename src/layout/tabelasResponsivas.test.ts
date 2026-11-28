import { describe, expect, it } from 'vitest';
import { rotularTabelas } from './tabelasResponsivas';

describe('Tabelas no celular', () => {
  it('deve copiar o nome de cada coluna para as células e manter os papéis de tabela', () => {
    document.body.innerHTML = `
      <div class="logs__tabela">
        <table>
          <thead><tr><th>Nome</th><th>Contato</th><th>Ações</th></tr></thead>
          <tbody><tr><td>Ana</td><td>(11) 9999-0000</td><td><button>Editar</button></td></tr></tbody>
        </table>
      </div>`;
    rotularTabelas();
    const celulas = Array.from(document.querySelectorAll('tbody td'));
    expect(celulas.map((c) => c.getAttribute('data-rotulo'))).toEqual(['Nome', 'Contato', 'Ações']);
    expect(celulas.every((c) => c.getAttribute('role') === 'cell')).toBe(true);
    expect(document.querySelector('table')?.classList.contains('tabela-responsiva')).toBe(true);
  });

  it('deve deixar de fora a tabela só para leitor de tela', () => {
    document.body.innerHTML = `<table class="visualmente-oculto"><thead><tr><th>Dia</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>`;
    rotularTabelas();
    expect(document.querySelector('td')?.hasAttribute('data-rotulo')).toBe(false);
  });
});
