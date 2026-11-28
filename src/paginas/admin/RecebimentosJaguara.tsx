import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, ConfirmacaoDoisFatores } from '../../componentes';
import { mensagemDoErro } from './erros';
import './admin.css';

type Configuracao = components['schemas']['ConfiguracaoPagamento'];

const ORIGEM: Record<Configuracao['origem'], string> = {
  ADMINISTRACAO: 'Configurada aqui',
  SERVIDOR: 'Configurada no servidor',
  NENHUMA: 'Nenhuma conta: pagamentos simulados',
};

/**
 * Conta Mercado Pago do Jaguara (UC-65): recebe o PANTERA e o plano Enterprise e é o aplicativo
 * que as empresas autorizam para receber dos tutores. Dá para configurar, testar e trocar quando
 * quiser; as credenciais ficam cifradas e nunca voltam para a tela.
 */
export function RecebimentosJaguara() {
  const [config, setConfig] = useState<Configuracao | null>(null);
  const [form, setForm] = useState({ accessToken: '', webhookSegredo: '', clientId: '', clientSecret: '', taxaPlataforma: '0' });
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro' | 'info'; titulo: string; mensagem?: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const [confirmarTroca, setConfirmarTroca] = useState(false);

  function aplicar(c: Configuracao) {
    setConfig(c);
    setForm({
      accessToken: '',
      webhookSegredo: '',
      clientId: c.clientId ?? '',
      clientSecret: '',
      taxaPlataforma: String(c.taxaPlataforma).replace('.', ','),
    });
  }

  useEffect(() => {
    void api.GET('/admin/pagamentos/configuracao').then(({ data, error }) => {
      if (error) setAviso({ tipo: 'erro', titulo: 'Não foi possível abrir', mensagem: mensagemDoErro(error) });
      else if (data) aplicar(data);
    });
  }, []);

  const trocaDeConta = !!config?.temAccessToken && form.accessToken.trim() !== '';
  const afetadas = (config?.assinaturasNaConta.pantera ?? 0) + (config?.assinaturasNaConta.enterprise ?? 0);

  async function salvar(codigo: string): Promise<string | null> {
    setEnviando(true);
    setAviso(null);
    const { data, error } = await api.PUT('/admin/pagamentos/configuracao', {
      params: { header: { 'x-codigo-2fa': codigo } },
      body: {
        ...(form.accessToken.trim() ? { accessToken: form.accessToken.trim() } : {}),
        ...(form.webhookSegredo.trim() ? { webhookSegredo: form.webhookSegredo.trim() } : {}),
        clientId: form.clientId.trim(),
        ...(form.clientSecret.trim() ? { clientSecret: form.clientSecret.trim() } : {}),
        taxaPlataforma: Number(form.taxaPlataforma.replace(',', '.')) || 0,
      },
    });
    setEnviando(false);
    if (error || !data) return mensagemDoErro(error);
    setConfirmarTroca(false);
    aplicar(data);
    setAviso({ tipo: 'sucesso', titulo: `Conta ${data.contaNome ?? ''} salva`.trim(), mensagem: 'Vale para os próximos pagamentos em até um minuto.' });
    return null;
  }

  async function testar() {
    const { data } = await api.POST('/admin/pagamentos/configuracao/teste');
    if (data) setAviso({ tipo: data.ok ? 'sucesso' : 'erro', titulo: data.mensagem });
  }

  async function remover(codigo: string): Promise<string | null> {
    const { data, error } = await api.DELETE('/admin/pagamentos/configuracao', {
      params: { header: { 'x-codigo-2fa': codigo } },
    });
    if (error || !data) return mensagemDoErro(error);
    setRemovendo(false);
    aplicar(data);
    setAviso({ tipo: 'info', titulo: data.simulado ? 'Conta removida: pagamentos simulados' : 'Conta removida: vale a do servidor' });
    return null;
  }

  if (!config) {
    return (
      <div className="pagina">
        <h1>Recebimentos do Jaguara</h1>
        {aviso ? <Alerta tipo="erro" titulo={aviso.titulo} mensagem={aviso.mensagem} /> : <p role="status">Carregando…</p>}
      </div>
    );
  }

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <div>
          <h1>Recebimentos do Jaguara</h1>
          <p className="pagina__descricao">
            A conta Mercado Pago que recebe o PANTERA e o plano Enterprise, e o aplicativo que as empresas autorizam para receber
            dos tutores (com a taxa do Jaguara).
          </p>
        </div>
        {config.temAccessToken && (
          <Botao variante="secundaria" icone="shield-check-outline" onClick={() => void testar()}>
            Testar conexão
          </Botao>
        )}
      </div>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      <Cartao titulo="Situação">
        <dl className="recebimentos-jaguara__dados">
          <div>
            <dt>Conta</dt>
            <dd>{config.contaNome ?? (config.simulado ? 'Nenhuma' : 'Configurada no servidor')}</dd>
          </div>
          <div>
            <dt>Origem</dt>
            <dd>{ORIGEM[config.origem]}</dd>
          </div>
          <div>
            <dt>Taxa do Jaguara</dt>
            <dd>{config.taxaPlataforma.toLocaleString('pt-BR')}% por pagamento às empresas</dd>
          </div>
          <div>
            <dt>Empresas podem conectar</dt>
            <dd>{config.clientId && config.temClientSecret ? 'Sim (aplicativo configurado)' : 'Não: falta o Client ID e o Client Secret'}</dd>
          </div>
          <div>
            <dt>Avisos do Mercado Pago</dt>
            <dd>{config.temWebhookSegredo ? 'Assinatura configurada' : 'Falta a assinatura secreta do webhook'}</dd>
          </div>
          {config.atualizadoEm && (
            <div>
              <dt>Última alteração</dt>
              <dd>
                {new Date(config.atualizadoEm).toLocaleString('pt-BR')}
                {config.configuradaPor ? ` por ${config.configuradaPor}` : ''}
              </dd>
            </div>
          )}
        </dl>
        {(config.urlWebhook || config.urlRetornoEmpresas) && (
          <p className="pagina__descricao">
            No painel do Mercado Pago (Suas integrações), cadastre o webhook {config.urlWebhook} com os eventos Pagamentos e
            Planos e assinaturas, e a URL de redirecionamento {config.urlRetornoEmpresas}.
          </p>
        )}
      </Cartao>

      <Cartao titulo={config.temAccessToken ? 'Trocar ou atualizar' : 'Configurar a conta'}>
        <p className="pagina__descricao">
          Copie as credenciais de produção do aplicativo do Jaguara no painel do Mercado Pago. Campo em branco mantém o que já está
          salvo; nada aqui volta a aparecer na tela.
        </p>
        <div className="recebimentos-jaguara__form">
          <Campo
            rotulo="Access Token"
            type="password"
            autoComplete="off"
            value={form.accessToken}
            onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
            ajuda={config.temAccessToken ? 'Preencha só para trocar de conta.' : 'Começa com APP_USR-.'}
          />
          <Campo
            rotulo="Assinatura secreta do webhook"
            type="password"
            autoComplete="off"
            value={form.webhookSegredo}
            onChange={(e) => setForm({ ...form, webhookSegredo: e.target.value })}
          />
          <Campo rotulo="Client ID" value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} />
          <Campo
            rotulo="Client Secret"
            type="password"
            autoComplete="off"
            value={form.clientSecret}
            onChange={(e) => setForm({ ...form, clientSecret: e.target.value })}
          />
          <Campo
            rotulo="Taxa do Jaguara (%)"
            inputMode="decimal"
            value={form.taxaPlataforma}
            onChange={(e) => setForm({ ...form, taxaPlataforma: e.target.value })}
            ajuda="Sobre cada pagamento de tutor para empresa pelo app. De 0 a 30."
          />
        </div>
        <div className="admin__acoes">
          <Botao carregando={enviando} onClick={() => setConfirmarTroca(true)}>
            Salvar
          </Botao>
          {config.origem === 'ADMINISTRACAO' && (
            <Botao variante="perigo-suave" onClick={() => setRemovendo(true)}>
              Remover conta
            </Botao>
          )}
        </div>
      </Cartao>

      <ConfirmacaoDoisFatores
        aberto={confirmarTroca || removendo}
        titulo={removendo ? 'Remover a conta do Jaguara?' : trocaDeConta ? 'Trocar a conta do Jaguara?' : 'Salvar a configuração?'}
        confirmar={removendo ? 'Remover' : 'Salvar'}
        perigo={removendo || (trocaDeConta && afetadas > 0)}
        aoConfirmar={(codigo) => (removendo ? remover(codigo) : salvar(codigo))}
        aoFechar={() => {
          setConfirmarTroca(false);
          setRemovendo(false);
        }}
      >
        {(removendo || trocaDeConta) && afetadas > 0 && (
          <p>
            {config.assinaturasNaConta.pantera} assinaturas PANTERA e {config.assinaturasNaConta.enterprise} planos Enterprise
            renovam sozinhos na conta atual. Elas serão canceladas lá e continuam valendo até o fim do período pago; depois, cada
            um renova de novo, já na conta nova. Cobranças abertas na conta atual expiram.
          </p>
        )}
      </ConfirmacaoDoisFatores>
    </div>
  );
}
