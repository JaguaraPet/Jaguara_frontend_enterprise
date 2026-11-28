import { useEffect } from 'react';

/*
 * Legenda (tooltip) no estilo do produto no lugar da do navegador (pedido de 25/11). Fica
 * montado uma vez na raiz e vale para todo elemento com `title` ou `data-dica`: ao passar o
 * mouse ou focar pelo teclado, o texto sai do `title` (que o navegador mostraria) para o
 * `data-dica`, e aparece num balão do produto, acima do elemento (ou abaixo, sem espaço).
 * O texto continua para o leitor de tela: vira o nome do elemento quando ele não tem outro, ou
 * a descrição dele.
 */

const ESPERA_MS = 350;

function alvoDa(origem: EventTarget | null): HTMLElement | null {
  if (!(origem instanceof Element)) return null;
  const el = origem.closest<HTMLElement>('[title], [data-dica]');
  if (!el || el.hasAttribute('data-dica-nativa')) return null;
  return el;
}

/** Move o title para o data-dica uma vez, guardando o texto para o leitor de tela. */
function prepararAlvo(el: HTMLElement): string {
  const titulo = el.getAttribute('title');
  if (titulo) {
    el.removeAttribute('title');
    if (!el.getAttribute('data-dica')) el.setAttribute('data-dica', titulo);
    const temNome = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent?.trim();
    if (!temNome) el.setAttribute('aria-label', titulo);
    else if (!el.getAttribute('aria-description') && el.textContent?.trim() !== titulo) {
      el.setAttribute('aria-description', titulo);
    }
  }
  return el.getAttribute('data-dica') ?? '';
}

export function DicasDoProduto() {
  useEffect(() => {
    const balao = document.createElement('div');
    balao.className = 'dica';
    balao.setAttribute('role', 'tooltip');
    balao.setAttribute('aria-hidden', 'true');
    let atual: HTMLElement | null = null;
    let espera: number | undefined;

    function posicionar(el: HTMLElement) {
      const zoom = Number(getComputedStyle(document.documentElement).getPropertyValue('--zoom')) || 1;
      const r = el.getBoundingClientRect();
      const alvo = { top: r.top / zoom, bottom: r.bottom / zoom, left: r.left / zoom, width: r.width / zoom };
      const largura = window.innerWidth / zoom;
      const b = balao.getBoundingClientRect();
      const larguraBalao = b.width / zoom;
      const alturaBalao = b.height / zoom;
      const acima = alvo.top - alturaBalao - 8 >= 4;
      const topo = acima ? alvo.top - alturaBalao - 8 : alvo.bottom + 8;
      const esquerda = Math.min(Math.max(4, alvo.left + alvo.width / 2 - larguraBalao / 2), largura - larguraBalao - 4);
      balao.style.top = `${topo}px`;
      balao.style.left = `${esquerda}px`;
      balao.dataset.lado = acima ? 'acima' : 'abaixo';
    }

    function mostrar(el: HTMLElement) {
      const texto = prepararAlvo(el);
      if (!texto) return;
      atual = el;
      window.clearTimeout(espera);
      espera = window.setTimeout(() => {
        if (atual !== el || !el.isConnected) return;
        balao.textContent = texto;
        // Dentro de uma janela (dialog), o balão vai junto, senão fica por baixo dela.
        const casa = el.closest('dialog') ?? document.body;
        if (balao.parentElement !== casa) casa.appendChild(balao);
        balao.classList.add('dica--visivel');
        posicionar(el);
      }, ESPERA_MS);
    }

    function esconder() {
      window.clearTimeout(espera);
      atual = null;
      balao.classList.remove('dica--visivel');
    }

    const aoEntrar = (e: Event) => {
      const el = alvoDa(e.target);
      if (el && el !== atual) mostrar(el);
      else if (!el && atual) esconder();
    };
    const aoSair = (e: PointerEvent | FocusEvent) => {
      if (!atual) return;
      const para = e.relatedTarget;
      if (para instanceof Node && atual.contains(para)) return;
      esconder();
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && atual) esconder();
    };

    document.addEventListener('pointerover', aoEntrar);
    document.addEventListener('pointerout', aoSair);
    document.addEventListener('focusin', aoEntrar);
    document.addEventListener('focusout', aoSair);
    document.addEventListener('pointerdown', esconder, true);
    document.addEventListener('scroll', esconder, true);
    document.addEventListener('keydown', aoTeclar, true);
    return () => {
      window.clearTimeout(espera);
      document.removeEventListener('pointerover', aoEntrar);
      document.removeEventListener('pointerout', aoSair);
      document.removeEventListener('focusin', aoEntrar);
      document.removeEventListener('focusout', aoSair);
      document.removeEventListener('pointerdown', esconder, true);
      document.removeEventListener('scroll', esconder, true);
      document.removeEventListener('keydown', aoTeclar, true);
      balao.remove();
    };
  }, []);
  return null;
}
