import { Link } from 'react-router';
import { Icone } from '../../componentes/Icone';
import type { NomeIcone } from '../../componentes/icones';
import { escolherMovimento, escolherTema, useMovimentoReduzido, usePreferenciaTema } from '../../tema/modo';
import type { PreferenciaTema } from '../../tema/modo';
import './configuracoes.css';

const TEMAS: { valor: PreferenciaTema; rotulo: string; icone: NomeIcone; detalhe: string }[] = [
  { valor: 'sistema', rotulo: 'Igual ao sistema', icone: 'theme-light-dark', detalhe: 'Segue o claro ou escuro do computador' },
  { valor: 'claro', rotulo: 'Claro', icone: 'white-balance-sunny', detalhe: 'Areia e Ouro Onça' },
  { valor: 'escuro', rotulo: 'Escuro', icone: 'weather-night', detalhe: 'Verde da mata, cansa menos a vista' },
];

/** Configurações de quem usa a Enterprise: aparência, movimento e atalhos da conta. Ficam neste navegador. */
export function Configuracoes() {
  const tema = usePreferenciaTema();
  const movimentoReduzido = useMovimentoReduzido();

  return (
    <div className="pagina configuracoes">
      <header>
        <h1>Configurações</h1>
        <p className="configuracoes__ajuda">Do jeito que fica melhor para você. Valem neste navegador.</p>
      </header>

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

      <section className="cartao" aria-labelledby="titulo-conta">
        <h2 id="titulo-conta" className="cartao__titulo">
          Conta
        </h2>
        <div className="configuracoes__atalhos">
          <Link className="botao-link" to="/seguranca">
            Verificação em duas etapas
          </Link>
          <Link className="botao-link" to="/privacidade">
            Privacidade e dados
          </Link>
        </div>
      </section>
    </div>
  );
}
