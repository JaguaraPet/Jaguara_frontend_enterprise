import { useState } from 'react';
import { Abas } from '../../componentes/Abas';
import { Icone } from '../../componentes/Icone';
import type { NomeIcone } from '../../componentes/icones';
import { escolherMovimento, escolherTema, useMovimentoReduzido, usePreferenciaTema } from '../../tema/modo';
import type { PreferenciaTema } from '../../tema/modo';
import { Privacidade } from './Privacidade';
import { Seguranca } from './Seguranca';
import './configuracoes.css';

type Parte = 'aparencia' | 'seguranca' | 'privacidade';
const PARTES: { chave: Parte; rotulo: string }[] = [
  { chave: 'aparencia', rotulo: 'Aparência' },
  { chave: 'seguranca', rotulo: 'Segurança' },
  { chave: 'privacidade', rotulo: 'Privacidade' },
];

const TEMAS: { valor: PreferenciaTema; rotulo: string; icone: NomeIcone; detalhe: string }[] = [
  { valor: 'sistema', rotulo: 'Igual ao sistema', icone: 'theme-light-dark', detalhe: 'Segue o claro ou escuro do computador' },
  { valor: 'claro', rotulo: 'Claro', icone: 'white-balance-sunny', detalhe: 'Areia e Ouro Onça' },
  { valor: 'escuro', rotulo: 'Escuro', icone: 'weather-night', detalhe: 'Verde da mata, cansa menos a vista' },
];

/**
 * Configurações de quem usa a Enterprise, em abas: aparência e movimento (ficam neste navegador),
 * segurança da conta (verificação em duas etapas) e privacidade. /seguranca e /privacidade abrem a
 * aba correspondente.
 */
export function Configuracoes({ aba = 'aparencia' }: { aba?: Parte }) {
  const [parte, setParte] = useState<Parte>(aba);
  const tema = usePreferenciaTema();
  const movimentoReduzido = useMovimentoReduzido();

  return (
    <div className="pagina configuracoes">
      <header>
        <h1>Configurações</h1>
        <p className="configuracoes__ajuda">Do jeito que fica melhor para você.</p>
      </header>
      <Abas abas={PARTES} ativa={parte} aoMudar={setParte} rotulo="Partes das configurações" id="configuracoes" />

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
        {parte === 'seguranca' && <Seguranca embutida />}
        {parte === 'privacidade' && <Privacidade embutida />}
      </div>
    </div>
  );
}
