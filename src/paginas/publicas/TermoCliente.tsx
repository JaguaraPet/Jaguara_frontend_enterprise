import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { URL_API } from '../../api/config';
import { Alerta, Botao } from '../../componentes';
import './termo-cliente.css';

interface Dados {
  empresa: string;
  termo: { titulo: string; versao: string; conteudo: string; dataVigencia: string };
  situacao: 'PENDENTE' | 'VIGENTE' | 'REVOGADO';
}

type Estado = { tipo: 'carregando' } | { tipo: 'pronto'; dados: Dados } | { tipo: 'expirado' } | { tipo: 'invalido' };

/**
 * Página pública do termo do cliente sem conta (UC-21, RN41, UX-01 seção 4.1): o cliente abre o
 * link do e-mail ou do WhatsApp, lê o termo da empresa e concorda; com o consentimento vigente, o
 * mesmo link permite revogar.
 */
export function TermoCliente() {
  const { token = '' } = useParams();
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    void fetch(`${URL_API}/consentimentos-clientes/${encodeURIComponent(token)}`)
      .then(async (r) => {
        if (!ativo) return;
        if (r.status === 410) setEstado({ tipo: 'expirado' });
        else if (!r.ok) setEstado({ tipo: 'invalido' });
        else setEstado({ tipo: 'pronto', dados: (await r.json()) as Dados });
      })
      .catch(() => ativo && setEstado({ tipo: 'invalido' }));
    return () => {
      ativo = false;
    };
  }, [token, versao]);

  async function enviar(acao: 'aceite' | 'revogacao') {
    setErro(null);
    setEnviando(true);
    const r = await fetch(`${URL_API}/consentimentos-clientes/${encodeURIComponent(token)}/${acao}`, { method: 'POST' }).catch(
      () => null,
    );
    setEnviando(false);
    if (!r?.ok) {
      setErro(r?.status === 410 ? 'O link venceu. Peça um novo à empresa.' : 'Não foi possível registrar agora. Tente de novo.');
      return;
    }
    setVersao((v) => v + 1);
  }

  return (
    <main className="entrar">
      <div className="entrar__cartao termo-cliente">
        <p className="entrar__marca">Jaguara</p>
        {estado.tipo === 'carregando' && <p role="status">Carregando o termo…</p>}
        {estado.tipo === 'expirado' && (
          <Alerta
            tipo="alerta"
            titulo="Este link venceu"
            mensagem="O pré-cadastro fica guardado por 7 dias. Peça à empresa para enviar um novo link."
          />
        )}
        {estado.tipo === 'invalido' && (
          <Alerta tipo="erro" titulo="Link inválido" mensagem="Confira se o endereço está completo ou peça um novo à empresa." />
        )}
        {estado.tipo === 'pronto' && (
          <>
            <h1>{estado.dados.termo.titulo}</h1>
            <p className="pagina__descricao">
              {estado.dados.empresa} · versão {estado.dados.termo.versao}, vigente desde{' '}
              {estado.dados.termo.dataVigencia.split('-').reverse().join('/')}
            </p>
            <div className="termo-cliente__texto" tabIndex={0} aria-label="Texto do termo">
              {estado.dados.termo.conteudo}
            </div>
            {erro && <Alerta tipo="erro" titulo={erro} />}
            {estado.dados.situacao === 'PENDENTE' && (
              <Botao larguraTotal carregando={enviando} onClick={() => void enviar('aceite')}>
                Concordo
              </Botao>
            )}
            {estado.dados.situacao === 'VIGENTE' && (
              <>
                <Alerta
                  tipo="sucesso"
                  titulo="Consentimento registrado"
                  mensagem={`Você concordou com o termo de ${estado.dados.empresa}. O comprovante foi enviado ao seu contato.`}
                />
                <Botao variante="secundaria" larguraTotal carregando={enviando} onClick={() => void enviar('revogacao')}>
                  Revogar consentimento
                </Botao>
              </>
            )}
            {estado.dados.situacao === 'REVOGADO' && (
              <Alerta tipo="info" titulo="Consentimento revogado" mensagem="A empresa foi avisada e os seus dados deixam de ser usados." />
            )}
          </>
        )}
      </div>
    </main>
  );
}
