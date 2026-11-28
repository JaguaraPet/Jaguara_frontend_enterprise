import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { Icone } from '../componentes/Icone';

/**
 * Volta do Mercado Pago (Checkout Pro): o tutor pagou (ou deixou o PIX ou o boleto para depois)
 * no navegador do celular. A confirmação chega pelo Mercado Pago; aqui só o leva de volta ao app.
 */
export function PagamentoConcluido() {
  const [parametros] = useSearchParams();
  const status = parametros.get('status') ?? parametros.get('collection_status');
  const aprovado = status === 'approved';
  const pendente = status === 'pending' || status === 'in_process';

  useEffect(() => {
    document.title = 'Pagamento · Jaguara';
  }, []);

  return (
    <section className="site-secao">
      <div className="site-secao__conteudo site-vazio">
        <Icone nome={aprovado ? 'check-circle-outline' : 'clock-outline'} />
        <h1>{aprovado ? 'Pagamento aprovado' : pendente ? 'Pagamento em andamento' : 'Pronto'}</h1>
        <p>
          {aprovado
            ? 'O Jaguara já está confirmando. Pode voltar para o app.'
            : pendente
              ? 'PIX e cartão confirmam em instantes; boleto, em até 3 dias úteis. Acompanhe em Pagamentos, no app.'
              : 'Se o pagamento não foi concluído, nada foi cobrado. Volte para o app e tente de novo.'}
        </p>
        <a className="site-botao" href="jaguara://pagamentos">
          Voltar para o app
        </a>
      </div>
    </section>
  );
}
