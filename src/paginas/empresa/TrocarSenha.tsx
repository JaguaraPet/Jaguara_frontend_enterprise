import { useState } from 'react';
import { api } from '../../api/cliente';
import { Alerta, Botao } from '../../componentes';
import { useConta } from '../../sessao/useConta';

/** Contas da demonstração usam um domínio que não recebe e-mail. */
const DEMONSTRACAO = /@demonstracao\.invalid$/i;

/**
 * Trocar a senha com a conta aberta (UC-03): a troca é sempre pelo link de 2 horas enviado ao
 * e-mail da conta, o mesmo do "Esqueci minha senha". Quem só está com a sessão aberta não troca a
 * senha sem ter acesso ao e-mail.
 */
export function TrocarSenha() {
  const conta = useConta();
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<'enviado' | 'falhou' | null>(null);

  async function enviar() {
    if (!conta) return;
    setEnviando(true);
    const resposta = await api
      .POST('/auth/senha/recuperacao', { body: { email: conta.email } })
      .catch(() => null);
    setEnviando(false);
    setResultado(!resposta || resposta.response.status >= 500 || resposta.response.status === 429 ? 'falhou' : 'enviado');
  }

  const demonstracao = !!conta && DEMONSTRACAO.test(conta.email);

  return (
    <section className="seguranca__bloco" aria-labelledby="titulo-senha">
      <h2 id="titulo-senha">Senha</h2>
      {demonstracao ? (
        <p>Na demonstração a senha não muda. Na sua conta, o link para trocar a senha chega por e-mail.</p>
      ) : (
        <>
          <p>
            Para trocar a senha, enviamos um link para {conta ? <strong>{conta.email}</strong> : 'o e-mail da conta'}. Ele
            vale por 2 horas e só pode ser usado uma vez.
          </p>
          {resultado === 'enviado' && (
            <Alerta
              tipo="sucesso"
              titulo="Confira seu e-mail"
              mensagem="Abra o link para criar a senha nova. As sessões em outros aparelhos serão encerradas."
            />
          )}
          {resultado === 'falhou' && (
            <Alerta tipo="erro" titulo="Não foi possível enviar agora" mensagem="Tente de novo em instantes." />
          )}
          <Botao variante="secundaria" carregando={enviando} disabled={!conta} onClick={() => void enviar()}>
            {resultado === 'enviado' ? 'Enviar outro link' : 'Enviar link para trocar a senha'}
          </Botao>
        </>
      )}
    </section>
  );
}
