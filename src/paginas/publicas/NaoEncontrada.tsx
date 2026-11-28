import { Link, useNavigate } from 'react-router';
import { Icone } from '../../componentes/Icone';

/**
 * Endereço que não existe (ou erro inesperado ao abrir uma tela): explica em português e leva de
 * volta, em vez da tela de erro padrão do React Router.
 */
export function NaoEncontrada({ erro = false }: { erro?: boolean }) {
  const navegar = useNavigate();
  return (
    <main className="entrar">
      <div className="entrar__cartao">
        <p className="entrar__marca">Jaguara</p>
        <h1>{erro ? 'Algo deu errado nesta tela' : 'Página não encontrada'}</h1>
        <p className="pagina__descricao">
          {erro
            ? 'Tente de novo em instantes. Se continuar, volte para o início.'
            : 'O endereço pode estar incompleto ou a página mudou de lugar.'}
        </p>
        <div className="configuracoes__atalhos">
          <button type="button" className="botao-link botao-link--discreto" onClick={() => void navegar(-1)}>
            <Icone nome="arrow-left" tamanho={18} />
            Voltar
          </button>
          <Link className="botao-link botao-link--primaria" to="/">
            Ir para o início
          </Link>
        </div>
      </div>
    </main>
  );
}
