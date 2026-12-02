import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Icone } from '../componentes/Icone';
import { escolherTema, temaEscuroAgora, usePreferenciaTema } from '../tema/modo';
import { caminhoSite, urlEnterprise } from './enderecos';
import './site.css';

const ANO = new Date().getFullYear();

/** Cabeçalho e rodapé das páginas públicas (homepage e página de cada empresa). */
export function LayoutSite() {
  // A chave muda a cada clique, mesmo no mesmo endereço: clicar de novo em "Baixar o app" depois de
  // rolar a página desce outra vez até a seção.
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    // Para uma seção da página (Como funciona, Planos, Dúvidas), desce com animação; sem ela para
    // quem pediu menos movimento no sistema.
    const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    const descer = (comportamento: ScrollBehavior) =>
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: comportamento, block: 'start' });
    descer(suave ? 'smooth' : 'auto');
    // Abrindo a página já com o endereço da seção, a fonte dos títulos chega depois e muda a altura
    // do que está acima; quando ela termina de carregar, a seção volta a ficar logo abaixo do topo.
    let ativo = true;
    if (document.fonts && document.fonts.status !== 'loaded') {
      void document.fonts.ready.then(() => {
        if (ativo) descer('auto');
      });
    }
    return () => {
      ativo = false;
    };
  }, [pathname, hash, key]);

  return (
    <div className="site">
      <header className="site-topo">
        <div className="site-topo__conteudo">
          <Link to={caminhoSite('/')} className="site-marca" aria-label="Jaguara, página inicial">
            <img className="site-marca__icone" src="/onca.webp" alt="" width={40} height={44} />
            Jaguara
          </Link>
          <nav aria-label="Principal" className="site-topo__nav">
            <Link to={`${caminhoSite('/')}#como-funciona`}>Como funciona</Link>
            <Link to={`${caminhoSite('/')}#planos`}>Planos</Link>
            <Link to={`${caminhoSite('/')}#duvidas`}>Dúvidas</Link>
            <BotaoModoEscuro />
            <a className="site-topo__entrar" href={`${urlEnterprise()}/entrar`}>
              Entrar
            </a>
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-rodape">
        <div className="site-rodape__conteudo">
          <div>
            <p className="site-marca site-marca--rodape">
              <img className="site-marca__icone" src="/onca.webp" alt="" width={34} height={37} /> Jaguara
            </p>
            <p>A vida do seu pet em um lugar só.</p>
          </div>
          <nav aria-label="Rodapé">
            <Link to={`${caminhoSite('/')}#planos`}>Planos</Link>
            <a href="https://github.com/JaguaraPet/Jaguara_doc/tree/main/docs/08-juridico" target="_blank" rel="noreferrer">
              Termos de uso e privacidade
            </a>
            <a href="mailto:contato@jaguarapet.com.br">contato@jaguarapet.com.br</a>
          </nav>
        </div>
        <p className="site-rodape__nota">
          © {ANO} Jaguara. Projeto de TCC. Dados tratados conforme a LGPD.
        </p>
      </footer>
    </div>
  );
}

/** Claro ou escuro, num toque; a escolha fica guardada neste navegador. */
function BotaoModoEscuro() {
  const escuro = temaEscuroAgora(usePreferenciaTema());
  return (
    <button
      type="button"
      className="site-topo__tema"
      onClick={() => escolherTema(escuro ? 'claro' : 'escuro')}
      aria-pressed={escuro}
      aria-label="Modo escuro"
      title={escuro ? 'Usar o modo claro' : 'Usar o modo escuro'}
    >
      <Icone nome={escuro ? 'white-balance-sunny' : 'weather-night'} tamanho={20} />
    </button>
  );
}
