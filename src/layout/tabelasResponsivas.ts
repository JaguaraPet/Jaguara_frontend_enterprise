/**
 * Tabelas no celular (UX-02): cada linha vira um cartão com o nome da coluna ao lado do valor.
 * Copia o título de cada coluna para as células (data-rotulo), que o CSS mostra em telas
 * estreitas, e mantém os papéis de tabela para o leitor de tela mesmo com outro display.
 */
const SELETOR = '.logs__tabela table, .admin__tabela table, table.relatorios__tabela';

export function rotularTabelas(raiz: ParentNode = document) {
  raiz.querySelectorAll<HTMLTableElement>(SELETOR).forEach((tabela) => {
    const titulos = Array.from(tabela.querySelectorAll('thead th')).map((th) => th.textContent?.trim() ?? '');
    if (titulos.length === 0) return;
    tabela.classList.add('tabela-responsiva');
    tabela.setAttribute('role', 'table');
    tabela.querySelectorAll('thead, tbody').forEach((g) => g.setAttribute('role', 'rowgroup'));
    tabela.querySelectorAll('tr').forEach((tr) => tr.setAttribute('role', 'row'));
    tabela.querySelectorAll('thead th').forEach((th) => th.setAttribute('role', 'columnheader'));
    tabela.querySelectorAll('tbody tr').forEach((tr) => {
      Array.from(tr.children).forEach((celula, i) => {
        celula.setAttribute('role', celula.tagName === 'TH' ? 'rowheader' : 'cell');
        const rotulo = titulos[i] ?? '';
        if (celula.getAttribute('data-rotulo') !== rotulo) celula.setAttribute('data-rotulo', rotulo);
      });
    });
  });
}

/** Rotula as tabelas agora e sempre que a página muda (React troca as linhas). */
export function observarTabelas() {
  let agendado = false;
  const rodar = () => {
    agendado = false;
    rotularTabelas();
  };
  new MutationObserver(() => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(rodar);
  }).observe(document.body, { childList: true, subtree: true });
  rotularTabelas();
}
