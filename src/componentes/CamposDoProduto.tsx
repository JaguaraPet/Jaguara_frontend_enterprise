import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as TecladoReact, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icone } from './Icone';

/*
 * Lista suspensa, calendário e relógio do produto no lugar dos do navegador (padrão de telas,
 * 25/11). Fica montado uma vez na raiz e vale para todo <select>, <input type="date"> e
 * <input type="time"> do sistema: o campo nativo continua no formulário (valor, validação,
 * leitores de tela, testes) e só a parte que abre é desenhada aqui. Um campo pode pedir o nativo
 * com o atributo data-nativo.
 */

type Alvo = HTMLSelectElement | HTMLInputElement;
type Tipo = 'lista' | 'data' | 'hora';

interface Item {
  tipo: 'opcao' | 'grupo';
  valor: string;
  rotulo: string;
  desabilitada?: boolean;
}

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const SEMANA_EXTENSO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const SUPORTA_POPOVER = typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

function tipoDo(el: Element | null): Tipo | null {
  if (el instanceof HTMLSelectElement) return el.multiple || el.size > 1 ? null : 'lista';
  if (el instanceof HTMLInputElement) return el.type === 'date' ? 'data' : el.type === 'time' ? 'hora' : null;
  return null;
}

function campoDoEvento(e: Event): Alvo | null {
  const alvo = e.target;
  if (!(alvo instanceof Element)) return null;
  const el = alvo.closest('select, input[type="date"], input[type="time"]');
  if (!el || el.hasAttribute('data-nativo')) return null;
  const campo = el as Alvo;
  if (campo.disabled || (campo instanceof HTMLInputElement && campo.readOnly)) return null;
  return tipoDo(campo) ? campo : null;
}

/** Troca o valor como se a pessoa tivesse escolhido no campo nativo (o React recebe o onChange). */
function definirValor(el: Alvo, valor: string) {
  const prototipo = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototipo, 'value')?.set?.call(el, valor);
  if (el instanceof HTMLInputElement) el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function rotuloDoCampo(el: Alvo): string {
  const aria = el.getAttribute('aria-label');
  if (aria) return aria;
  const label = el.labels?.[0];
  if (!label) return '';
  // Só o texto do rótulo, sem as opções da lista que fica dentro dele.
  const copia = label.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('select, input, textarea, button').forEach((c) => c.remove());
  return (copia.textContent ?? '').replace(/\s+/g, ' ').trim();
}

const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

function lerOpcoes(el: HTMLSelectElement): Item[] {
  const itens: Item[] = [];
  for (const filho of Array.from(el.children)) {
    if (filho instanceof HTMLOptGroupElement) {
      itens.push({ tipo: 'grupo', valor: '', rotulo: filho.label });
      for (const o of Array.from(filho.children)) {
        if (o instanceof HTMLOptionElement && !o.hidden) {
          itens.push({ tipo: 'opcao', valor: o.value, rotulo: o.text, desabilitada: o.disabled || filho.disabled });
        }
      }
    } else if (filho instanceof HTMLOptionElement && !filho.hidden) {
      itens.push({ tipo: 'opcao', valor: filho.value, rotulo: filho.text, desabilitada: filho.disabled });
    }
  }
  return itens;
}

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const isoDoDia = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
const diaDoIso = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, (m ?? 1) - 1, d ?? 1);
};
const somarDias = (iso: string, dias: number) => {
  const d = diaDoIso(iso);
  d.setDate(d.getDate() + dias);
  return isoDoDia(d);
};
const somarMeses = (iso: string, meses: number) => {
  const d = diaDoIso(iso);
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + meses);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimo));
  return isoDoDia(d);
};

function horarios(el: HTMLInputElement): Item[] {
  const passo = Number(el.step) > 0 ? Number(el.step) / 60 : 1;
  // Lista de 15 em 15 minutos (ou o passo do campo, se maior); outros minutos a pessoa digita.
  const intervalo = Math.max(15, Math.round(passo));
  const minimo = el.min ? Number(el.min.slice(0, 2)) * 60 + Number(el.min.slice(3, 5)) : 0;
  const maximo = el.max ? Number(el.max.slice(0, 2)) * 60 + Number(el.max.slice(3, 5)) : 24 * 60 - 1;
  const lista: string[] = [];
  for (let m = 0; m < 24 * 60; m += intervalo) {
    if (m >= minimo && m <= maximo) lista.push(`${doisDigitos(Math.floor(m / 60))}:${doisDigitos(m % 60)}`);
  }
  const atual = el.value.slice(0, 5);
  if (atual && !lista.includes(atual)) lista.push(atual);
  lista.sort();
  return lista.map((h) => ({ tipo: 'opcao', valor: h, rotulo: h }));
}

/** Caixa que abre embaixo (ou em cima, sem espaço) do campo, na camada de cima de tudo. */
function Flutuante({
  el,
  aoFechar,
  rotulo,
  larguraMinima,
  larguraMaxima = Infinity,
  children,
}: {
  el: Alvo;
  aoFechar: (devolverFoco: boolean) => void;
  rotulo: string;
  larguraMinima: number;
  larguraMaxima?: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [posicao, setPosicao] = useState<CSSProperties>({ opacity: 0 });
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  useLayoutEffect(() => {
    const caixa = ref.current;
    if (!caixa) return;
    try {
      if (typeof caixa.showPopover === 'function') caixa.showPopover();
    } catch {
      // Sem a camada de cima: fica por cima pelo z-index.
    }
    const posicionar = () => {
      if (!el.isConnected) return fechar.current(false);
      // Com a escala da tela (zoom na raiz), as medidas vêm na escala e a posição é dada sem ela.
      const zoom = Number(getComputedStyle(document.documentElement).getPropertyValue('--zoom')) || 1;
      const r = el.getBoundingClientRect();
      const alturaJanela = window.innerHeight / zoom;
      const larguraJanela = window.innerWidth / zoom;
      const campo = { top: r.top / zoom, bottom: r.bottom / zoom, left: r.left / zoom, width: r.width / zoom };
      const largura = Math.min(Math.max(campo.width, larguraMinima), larguraMaxima, larguraJanela - 16);
      const embaixo = alturaJanela - campo.bottom - 12;
      const emCima = campo.top - 12;
      // Altura de que a caixa precisa (o calendário inteiro, ou a lista até 360 px).
      const precisa = Math.min(caixa.scrollHeight / zoom, 400);
      const paraCima = embaixo < precisa && emCima > embaixo;
      const alturaMaxima = Math.max(160, Math.min(400, paraCima ? emCima : embaixo));
      setPosicao({
        left: Math.max(8, Math.min(campo.left, larguraJanela - largura - 8)),
        width: largura,
        maxHeight: alturaMaxima,
        ...(paraCima ? { bottom: alturaJanela - campo.top + 6, top: 'auto' } : { top: campo.bottom + 6, bottom: 'auto' }),
      });
    };
    posicionar();
    // Só o clique (ou toque, que o celular converte em mousedown) fora fecha. Arrastar para rolar a
    // tela, com o teclado aberto, não fecha a lista.
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Node;
      if (caixa.contains(alvo) || alvo === el || el.contains(alvo)) return;
      // Clique em outro campo: quem abre o outro é o ouvinte geral.
      if (campoDoEvento(e)) return;
      fechar.current(false);
    };
    window.addEventListener('resize', posicionar);
    document.addEventListener('scroll', posicionar, true);
    document.addEventListener('mousedown', fora, true);
    return () => {
      window.removeEventListener('resize', posicionar);
      document.removeEventListener('scroll', posicionar, true);
      document.removeEventListener('mousedown', fora, true);
    };
  }, [el, larguraMinima, larguraMaxima]);

  // Dentro de uma janela (dialog), a caixa fica dentro dela para continuar clicável.
  const destino = el.closest('dialog') ?? document.body;
  return createPortal(
    <div
      ref={ref}
      className="flutuante"
      // A caixa entra na camada de cima (acima da janela aberta) pelo popover, onde ele existe.
      {...(SUPORTA_POPOVER ? { popover: 'manual' } : {})}
      role="dialog"
      aria-label={rotulo}
      style={posicao}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          fechar.current(true);
        }
        if (e.key === 'Tab') fechar.current(true);
      }}
    >
      {children}
    </div>,
    destino,
  );
}

/** Opções da lista suspensa (e as horas do relógio), com busca quando são muitas. */
function ListaDeOpcoes({
  itens,
  valor,
  rotulo,
  buscavel,
  aoEscolher,
}: {
  itens: Item[];
  valor: string;
  rotulo: string;
  buscavel: boolean;
  aoEscolher: (valor: string) => void;
}) {
  const [busca, setBusca] = useState('');
  const visiveis = useMemo(() => {
    if (!busca.trim()) return itens;
    const termo = semAcento(busca.trim());
    return itens.filter((i) => i.tipo === 'opcao' && semAcento(i.rotulo).includes(termo));
  }, [itens, busca]);
  const escolhiveis = visiveis.map((i, n) => (i.tipo === 'opcao' && !i.desabilitada ? n : -1)).filter((n) => n >= 0);
  const [ativo, setAtivo] = useState(() => {
    const n = itens.findIndex((i) => i.tipo === 'opcao' && i.valor === valor);
    return n >= 0 ? n : (escolhiveis[0] ?? -1);
  });
  const listaRef = useRef<HTMLDivElement>(null);
  const buscaRef = useRef<HTMLInputElement>(null);
  const id = useMemo(() => `lista-${Math.random().toString(36).slice(2, 8)}`, []);

  useEffect(() => {
    if (buscavel) buscaRef.current?.focus({ preventScroll: true });
    else listaRef.current?.focus({ preventScroll: true });
  }, [buscavel]);

  useEffect(() => {
    if (busca) setAtivo(escolhiveis[0] ?? -1);
    // Só quando a busca muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  useEffect(() => {
    listaRef.current?.querySelector(`[data-indice="${ativo}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [ativo]);

  const mover = (passo: number) => {
    if (escolhiveis.length === 0) return;
    const pos = escolhiveis.indexOf(ativo);
    const proximo = pos < 0 ? 0 : Math.min(escolhiveis.length - 1, Math.max(0, pos + passo));
    setAtivo(escolhiveis[proximo]);
  };

  const teclar = (e: TecladoReact) => {
    if (e.key === 'ArrowDown') mover(1);
    else if (e.key === 'ArrowUp') mover(-1);
    else if (e.key === 'PageDown') mover(8);
    else if (e.key === 'PageUp') mover(-8);
    else if (e.key === 'Home' && !buscavel) setAtivo(escolhiveis[0] ?? -1);
    else if (e.key === 'End' && !buscavel) setAtivo(escolhiveis[escolhiveis.length - 1] ?? -1);
    else if (e.key === 'Enter') {
      const item = visiveis[ativo];
      if (item && item.tipo === 'opcao' && !item.desabilitada) aoEscolher(item.valor);
    } else if (!buscavel && e.key.length === 1 && /\S/.test(e.key)) {
      // Digitar uma letra pula para a próxima opção que começa com ela.
      const letra = semAcento(e.key);
      const depois = escolhiveis.filter((n) => n > ativo).concat(escolhiveis.filter((n) => n <= ativo));
      const achou = depois.find((n) => semAcento(visiveis[n].rotulo).startsWith(letra));
      if (achou !== undefined) setAtivo(achou);
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div className="flutuante__lista-caixa" onKeyDown={teclar}>
      {buscavel && (
        <div className="flutuante__busca">
          <Icone nome="magnify" tamanho={18} />
          <input
            ref={buscaRef}
            type="search"
            data-nativo
            placeholder="Buscar"
            aria-label={`Buscar em ${rotulo}`}
            aria-controls={id}
            aria-activedescendant={ativo >= 0 ? `${id}-${ativo}` : undefined}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
      )}
      <div
        ref={listaRef}
        id={id}
        className="flutuante__lista"
        role="listbox"
        aria-label={rotulo}
        tabIndex={buscavel ? -1 : 0}
        aria-activedescendant={ativo >= 0 ? `${id}-${ativo}` : undefined}
      >
        {visiveis.length === 0 && <p className="flutuante__vazio">Nada encontrado.</p>}
        {visiveis.map((item, n) =>
          item.tipo === 'grupo' ? (
            <div key={`g-${n}`} className="flutuante__grupo" role="presentation">
              {item.rotulo}
            </div>
          ) : (
            <div
              key={`o-${n}`}
              id={`${id}-${n}`}
              data-indice={n}
              role="option"
              aria-selected={item.valor === valor}
              aria-disabled={item.desabilitada || undefined}
              className={[
                'flutuante__opcao',
                n === ativo ? 'flutuante__opcao--ativa' : '',
                item.valor === valor ? 'flutuante__opcao--escolhida' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onMouseEnter={() => !item.desabilitada && setAtivo(n)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => !item.desabilitada && aoEscolher(item.valor)}
            >
              <span>{item.rotulo || ' '}</span>
              {item.valor === valor && <Icone nome="check" tamanho={18} />}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

/** Calendário do produto: mês com dias, troca rápida de mês e ano, Hoje e Limpar. */
function Calendario({ el, aoEscolher }: { el: HTMLInputElement; aoEscolher: (valor: string) => void }) {
  const hoje = isoDoDia(new Date());
  const valor = el.value;
  const minimo = el.min || '';
  const maximo = el.max || '';
  const permitido = (iso: string) => (!minimo || iso >= minimo) && (!maximo || iso <= maximo);
  const [foco, setFoco] = useState(() => valor || (permitido(hoje) ? hoje : minimo || maximo || hoje));
  const [modo, setModo] = useState<'dias' | 'meses'>('dias');
  const gradeRef = useRef<HTMLDivElement>(null);
  const tecladoAtivo = useRef(false);

  const inicioMes = diaDoIso(`${foco.slice(0, 7)}-01`);
  const primeiro = somarDias(isoDoDia(inicioMes), -inicioMes.getDay());
  const dias = Array.from({ length: 42 }, (_, n) => somarDias(primeiro, n));
  const ano = Number(foco.slice(0, 4));
  const mes = Number(foco.slice(5, 7)) - 1;

  useEffect(() => {
    if (modo !== 'dias') return;
    const botao = gradeRef.current?.querySelector<HTMLButtonElement>(`[data-dia="${foco}"]`);
    botao?.focus({ preventScroll: true });
  }, [foco, modo]);

  const teclar = (e: TecladoReact) => {
    if (modo !== 'dias') return;
    const passos: Record<string, () => string> = {
      ArrowLeft: () => somarDias(foco, -1),
      ArrowRight: () => somarDias(foco, 1),
      ArrowUp: () => somarDias(foco, -7),
      ArrowDown: () => somarDias(foco, 7),
      PageUp: () => somarMeses(foco, e.shiftKey ? -12 : -1),
      PageDown: () => somarMeses(foco, e.shiftKey ? 12 : 1),
      Home: () => somarDias(foco, -diaDoIso(foco).getDay()),
      End: () => somarDias(foco, 6 - diaDoIso(foco).getDay()),
    };
    const passo = passos[e.key];
    if (passo) {
      e.preventDefault();
      tecladoAtivo.current = true;
      setFoco(passo());
    }
  };

  return (
    <div className="calendario" onKeyDown={teclar}>
      <div className="calendario__topo">
        <button
          type="button"
          className="calendario__titulo"
          aria-label={modo === 'dias' ? `${MESES[mes]} de ${ano}. Trocar o mês ou o ano` : `Ano ${ano}`}
          onClick={() => setModo(modo === 'dias' ? 'meses' : 'dias')}
        >
          {modo === 'dias' ? `${MESES[mes]} de ${ano}` : String(ano)}
          <Icone nome="chevron-down" tamanho={18} />
        </button>
        <div className="calendario__setas">
          <button
            type="button"
            aria-label={modo === 'dias' ? 'Mês anterior' : 'Ano anterior'}
            onClick={() => setFoco(somarMeses(foco, modo === 'dias' ? -1 : -12))}
          >
            <Icone nome="chevron-left" tamanho={20} />
          </button>
          <button
            type="button"
            aria-label={modo === 'dias' ? 'Próximo mês' : 'Próximo ano'}
            onClick={() => setFoco(somarMeses(foco, modo === 'dias' ? 1 : 12))}
          >
            <Icone nome="chevron-right" tamanho={20} />
          </button>
        </div>
      </div>

      {modo === 'meses' ? (
        <div className="calendario__meses">
          {MESES.map((nome, n) => (
            <button
              key={nome}
              type="button"
              aria-pressed={n === mes}
              className="calendario__mes"
              onClick={() => {
                setFoco(somarMeses(foco, n - mes));
                setModo('dias');
              }}
            >
              {nome.slice(0, 3)}
            </button>
          ))}
        </div>
      ) : (
        <div ref={gradeRef} className="calendario__grade" role="grid" aria-label={`${MESES[mes]} de ${ano}`}>
          {SEMANA.map((d, n) => (
            <span key={n} className="calendario__semana" role="columnheader" aria-label={SEMANA_EXTENSO[n]}>
              {d}
            </span>
          ))}
          {dias.map((dia) => {
            const fora = Number(dia.slice(5, 7)) - 1 !== mes;
            const pode = permitido(dia);
            return (
              <button
                key={dia}
                type="button"
                data-dia={dia}
                tabIndex={dia === foco ? 0 : -1}
                disabled={!pode}
                aria-pressed={dia === valor}
                aria-label={`${Number(dia.slice(8))} de ${MESES[Number(dia.slice(5, 7)) - 1]} de ${dia.slice(0, 4)}${dia === hoje ? ', hoje' : ''}`}
                className={[
                  'calendario__dia',
                  fora ? 'calendario__dia--fora' : '',
                  dia === hoje ? 'calendario__dia--hoje' : '',
                  dia === valor ? 'calendario__dia--escolhido' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => aoEscolher(dia)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (pode) aoEscolher(dia);
                  }
                }}
              >
                {Number(dia.slice(8))}
              </button>
            );
          })}
        </div>
      )}

      <div className="calendario__rodape">
        {!el.required ? (
          <button type="button" className="calendario__acao" onClick={() => aoEscolher('')}>
            Limpar
          </button>
        ) : (
          <span />
        )}
        {permitido(hoje) && (
          <button type="button" className="calendario__acao" onClick={() => aoEscolher(hoje)}>
            Hoje
          </button>
        )}
      </div>
    </div>
  );
}

/** Ouvinte geral: um clique, toque ou tecla que abriria a parte nativa abre a do produto. */
export function CamposDoProduto() {
  const [aberto, setAberto] = useState<{ el: Alvo; tipo: Tipo } | null>(null);
  const atual = useRef(aberto);
  atual.current = aberto;

  useEffect(() => {
    let toque: { x: number; y: number } | null = null;
    const abrir = (el: Alvo) => {
      if (atual.current?.el === el) {
        setAberto(null);
        return;
      }
      el.focus({ preventScroll: true });
      setAberto({ el, tipo: tipoDo(el)! });
    };
    const aoApertar = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const el = campoDoEvento(e);
      if (!el) return;
      e.preventDefault();
      abrir(el);
    };
    const aoComecarToque = (e: TouchEvent) => {
      const t = e.touches[0];
      toque = t ? { x: t.clientX, y: t.clientY } : null;
    };
    const aoTerminarToque = (e: TouchEvent) => {
      const el = campoDoEvento(e);
      const t = e.changedTouches[0];
      if (!el || !toque || !t) return;
      // Foi rolagem, não toque no campo.
      if (Math.hypot(t.clientX - toque.x, t.clientY - toque.y) > 10) return;
      e.preventDefault();
      abrir(el);
    };
    // Alguns navegadores abrem o calendário no clique, não no apertar.
    const aoClicar = (e: MouseEvent) => {
      if (campoDoEvento(e)) e.preventDefault();
    };
    const aoTeclar = (e: KeyboardEvent) => {
      // Esc com a caixa aberta fecha só ela (não a janela de cadastro em volta).
      if (e.key === 'Escape' && atual.current) {
        e.preventDefault();
        e.stopPropagation();
        const { el } = atual.current;
        setAberto(null);
        el.focus({ preventScroll: true });
        return;
      }
      const el = campoDoEvento(e);
      if (!el) return;
      const tipo = tipoDo(el);
      const abre =
        (e.key === 'ArrowDown' && e.altKey) || e.key === 'F4' || (tipo === 'lista' && (e.key === ' ' || e.key === 'Enter'));
      if (!abre) return;
      e.preventDefault();
      abrir(el);
    };
    document.addEventListener('mousedown', aoApertar, true);
    document.addEventListener('touchstart', aoComecarToque, { capture: true, passive: true });
    document.addEventListener('touchend', aoTerminarToque, { capture: true, passive: false });
    document.addEventListener('click', aoClicar, true);
    document.addEventListener('keydown', aoTeclar, true);
    return () => {
      document.removeEventListener('mousedown', aoApertar, true);
      document.removeEventListener('touchstart', aoComecarToque, true);
      document.removeEventListener('touchend', aoTerminarToque, true);
      document.removeEventListener('click', aoClicar, true);
      document.removeEventListener('keydown', aoTeclar, true);
    };
  }, []);

  if (!aberto) return null;
  const { el, tipo } = aberto;
  const fechar = (devolverFoco: boolean) => {
    setAberto(null);
    if (devolverFoco) el.focus({ preventScroll: true });
  };
  const escolher = (valor: string) => {
    if (valor !== el.value) definirValor(el, valor);
    fechar(true);
  };
  const rotulo = rotuloDoCampo(el) || (tipo === 'data' ? 'Escolher a data' : tipo === 'hora' ? 'Escolher a hora' : 'Opções');

  return (
    <Flutuante
      el={el}
      aoFechar={fechar}
      rotulo={rotulo}
      larguraMinima={tipo === 'data' ? 304 : tipo === 'hora' ? 140 : 200}
      larguraMaxima={tipo === 'data' ? 320 : tipo === 'hora' ? 200 : Infinity}
    >
      {tipo === 'lista' ? (
        <ListaDeOpcoes
          itens={lerOpcoes(el as HTMLSelectElement)}
          valor={el.value}
          rotulo={rotulo}
          buscavel={(el as HTMLSelectElement).options.length > 7}
          aoEscolher={escolher}
        />
      ) : tipo === 'data' ? (
        <Calendario el={el as HTMLInputElement} aoEscolher={escolher} />
      ) : (
        <ListaDeOpcoes itens={horarios(el as HTMLInputElement)} valor={el.value.slice(0, 5)} rotulo={rotulo} buscavel={false} aoEscolher={escolher} />
      )}
    </Flutuante>
  );
}
