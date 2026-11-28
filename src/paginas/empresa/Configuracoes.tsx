import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Abas } from '../../componentes/Abas';
import { Icone } from '../../componentes/Icone';
import type { NomeIcone } from '../../componentes/icones';
import {
  escolherEscala,
  escolherMovimento,
  escolherTema,
  fatorDaEscala,
  useMovimentoReduzido,
  usePreferenciaEscala,
  usePreferenciaTema,
} from '../../tema/modo';
import type { PreferenciaEscala, PreferenciaTema } from '../../tema/modo';
import { Privacidade } from './Privacidade';
import { MeusDados } from './MeusDados';
import { Seguranca } from './Seguranca';
import './configuracoes.css';

type Parte = 'dados' | 'aparencia' | 'seguranca' | 'privacidade';
const PARTES: { chave: Parte; rotulo: string }[] = [
  { chave: 'dados', rotulo: 'Meus dados' },
  { chave: 'aparencia', rotulo: 'Aparência' },
  { chave: 'seguranca', rotulo: 'Segurança' },
  { chave: 'privacidade', rotulo: 'Privacidade' },
];

const ESCALAS: { valor: PreferenciaEscala; rotulo: string }[] = [
  { valor: '80', rotulo: '80%' },
  { valor: '90', rotulo: '90%' },
  { valor: '100', rotulo: '100% (padrão)' },
  { valor: '110', rotulo: '110%' },
  { valor: '125', rotulo: '125%' },
  { valor: '150', rotulo: '150%' },
  { valor: 'auto', rotulo: 'Automático' },
];

const TEMAS: { valor: PreferenciaTema; rotulo: string; icone: NomeIcone; detalhe: string }[] = [
  { valor: 'sistema', rotulo: 'Igual ao sistema', icone: 'theme-light-dark', detalhe: 'Segue o claro ou escuro do computador' },
  { valor: 'claro', rotulo: 'Claro', icone: 'white-balance-sunny', detalhe: 'Areia e Ouro Onça' },
  { valor: 'escuro', rotulo: 'Escuro', icone: 'weather-night', detalhe: 'Verde da mata, cansa menos a vista' },
];

/**
 * Configurações de quem usa a Enterprise, em abas: aparência e movimento (ficam neste navegador),
 * segurança da conta (trocar a senha pelo e-mail e verificação em duas etapas) e privacidade. /seguranca e /privacidade abrem a
 * aba correspondente.
 */
export function Configuracoes({ aba = 'dados', partes: so }: { aba?: Parte; partes?: Parte[] }) {
  // A administração usa só parte das abas (aparência e segurança).
  const partes = so ? PARTES.filter((p) => so.includes(p.chave)) : PARTES;
  // ?aba=dados (o nome no topo) abre a aba pedida; um clique nas abas troca normalmente.
  const [parametros] = useSearchParams();
  const pedida = (partes.some((p) => p.chave === parametros.get('aba')) ? parametros.get('aba') : aba) as Parte;
  const [escolha, setEscolha] = useState<{ pedida: Parte; parte: Parte }>({ pedida, parte: pedida });
  const parte = escolha.pedida === pedida ? escolha.parte : pedida;
  const setParte = (p: Parte) => setEscolha({ pedida, parte: p });
  const tema = usePreferenciaTema();
  const movimentoReduzido = useMovimentoReduzido();
  const escala = usePreferenciaEscala();

  return (
    <div className="pagina configuracoes">
      <header>
        <h1>Configurações</h1>
        <p className="configuracoes__ajuda">Do jeito que fica melhor para você.</p>
      </header>
      <Abas abas={partes} ativa={parte} aoMudar={setParte} rotulo="Partes das configurações" id="configuracoes" />

      <div id="configuracoes-painel" role="tabpanel" aria-labelledby={`configuracoes-aba-${parte}`} className="configuracoes__painel">
        {parte === 'aparencia' && (
          <>
          <section className="cartao" aria-labelledby="titulo-aparencia">
            <h2 id="titulo-aparencia" className="cartao__titulo">
              Aparência
            </h2>
            <div className="configuracoes__temas" role="radiogroup" aria-labelledby="titulo-aparencia">
              {TEMAS.map((t) => (
                <label key={t.valor} className={`configuracoes__tema${tema === t.valor ? ' configuracoes__tema--ativo' : ''}`}>
                  <input
                    type="radio"
                    name="tema"
                    value={t.valor}
                    checked={tema === t.valor}
                    onChange={() => escolherTema(t.valor)}
                  />
                  <Icone nome={t.icone} tamanho={24} />
                  <span className="configuracoes__tema-rotulo">{t.rotulo}</span>
                  <span className="configuracoes__tema-detalhe">{t.detalhe}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="cartao" aria-labelledby="titulo-escala">
            <h2 id="titulo-escala" className="cartao__titulo">
              Tamanho da tela
            </h2>
            <p className="configuracoes__tema-detalhe">
              O padrão é 100%. No automático, tudo cresce em monitores grandes
              {escala === 'auto' ? ` (agora em ${Math.round(fatorDaEscala('auto') * 100)}%)` : ''}.
            </p>
            <div className="configuracoes__escalas" role="radiogroup" aria-labelledby="titulo-escala">
              {ESCALAS.map((e) => (
                <label key={e.valor} className={`configuracoes__escala${escala === e.valor ? ' configuracoes__escala--ativa' : ''}`}>
                  <input
                    type="radio"
                    name="escala"
                    value={e.valor}
                    checked={escala === e.valor}
                    onChange={() => escolherEscala(e.valor)}
                  />
                  {e.rotulo}
                </label>
              ))}
            </div>
          </section>

          <section className="cartao" aria-labelledby="titulo-movimento">
            <h2 id="titulo-movimento" className="cartao__titulo">
              Movimento
            </h2>
            <label className="configuracoes__opcao">
              <input
                type="checkbox"
                checked={movimentoReduzido}
                onChange={(e) => escolherMovimento(e.target.checked)}
              />
              <span>
                <strong>Reduzir as animações</strong>
                <span className="configuracoes__tema-detalhe">Páginas e botões mudam sem deslizar.</span>
              </span>
            </label>
          </section>

          </>
        )}
        {parte === 'dados' && <MeusDados />}
        {parte === 'seguranca' && <Seguranca embutida />}
        {parte === 'privacidade' && <Privacidade embutida />}
      </div>
    </div>
  );
}
