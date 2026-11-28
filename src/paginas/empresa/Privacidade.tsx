import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Dialogo } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import '../admin/admin.css';
import './privacidade.css';

type Consentimento = components['schemas']['Consentimento'];
type Exclusao = components['schemas']['ExclusaoAgendada'];
type Aviso = { tipo: 'sucesso' | 'erro' | 'alerta' | 'info'; titulo: string; mensagem?: string };

const data = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');

/** Mesmo critério da API: sem diferenciar maiúsculas, acentos e espaços. */
const normal = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Baixa um JSON pelo navegador, sem passar por servidor de arquivos. */
function baixarJson(conteudo: unknown, nome: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(conteudo, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.click();
  URL.revokeObjectURL(url);
}

/** Privacidade da conta da empresa (UC-46, LGPD): consentimentos, exportação, correção e exclusão. */
export function Privacidade({ embutida = false }: { embutida?: boolean }) {
  const [lista, setLista] = useState<Consentimento[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [exportando, setExportando] = useState(false);
  const [senha, setSenha] = useState('');
  const [excluindo, setExcluindo] = useState(false);
  const usuario = useUsuario();
  const ehEmpresa = usuario?.tipo === 'EMPRESA';
  const [nomeEmpresa, setNomeEmpresa] = useState('');
  const [exclusao, setExclusao] = useState<Exclusao | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [nomeDigitado, setNomeDigitado] = useState('');
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);

  // UC-46 FA2: a conta da empresa tem prazo de arrependimento; mostra a exclusão já marcada.
  useEffect(() => {
    if (!ehEmpresa || !usuario?.empresaId) return;
    let ativo = true;
    void Promise.all([
      api.GET('/privacidade/exclusao'),
      api.GET('/empresas/{empresaId}', { params: { path: { empresaId: usuario.empresaId } } }),
    ])
      .then(([e, emp]) => {
        if (!ativo) return;
        setExclusao(e.data && 'executarEm' in e.data ? e.data : null);
        setNomeEmpresa(emp.data?.nomeFantasia ?? '');
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [ehEmpresa, usuario?.empresaId, versao]);

  useEffect(() => {
    let ativo = true;
    void api.GET('/privacidade/consentimentos').then(({ data: d }) => {
      if (ativo) setLista(d ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [versao]);

  async function alternar(c: Consentimento, aceito: boolean) {
    const { error } = await api.PUT('/privacidade/consentimentos', { body: [{ termoId: c.termoId!, aceito }] });
    if (error) {
      // CT-46-02: termo obrigatório só deixa de valer com a exclusão da conta.
      setAviso({
        tipo: 'alerta',
        titulo: 'Este termo é necessário para usar o Jaguara',
        mensagem: `${mensagemDoErro(error)} Se não quiser mais, peça a exclusão da conta abaixo.`,
      });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: aceito ? 'Consentimento registrado' : 'Consentimento revogado' });
    setVersao((v) => v + 1);
  }

  async function exportar() {
    setExportando(true);
    const { data: dados, error } = await api.GET('/privacidade/exportacao');
    setExportando(false);
    if (error || !dados) {
      setAviso({ tipo: 'erro', titulo: 'Não foi possível exportar agora' });
      return;
    }
    baixarJson(dados, 'dados-jaguara.json');
  }

  async function pedirCorrecao() {
    const { error } = await api.POST('/privacidade/solicitacoes', { body: { tipo: 'CORRECAO_DADOS' } });
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Pedido não registrado', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: 'Pedido de correção registrado', mensagem: 'O suporte responde em até 15 dias.' },
    );
  }

  async function agendarExclusao(evento: FormEvent) {
    evento.preventDefault();
    setExcluindo(true);
    setErroExclusao(null);
    const { data: d, error } = await api.POST('/privacidade/solicitacoes', {
      body: { tipo: 'EXCLUSAO_DADOS', senha, confirmacao: nomeDigitado },
    });
    setExcluindo(false);
    setSenha('');
    if (error) {
      setErroExclusao(mensagemDoErro(error));
      return;
    }
    setConfirmando(false);
    setNomeDigitado('');
    setAviso({
      tipo: 'alerta',
      titulo: `Exclusão marcada para ${data(d?.executarEm)}`,
      mensagem: 'Enviamos um e-mail com o aviso. Até lá tudo continua funcionando, e dá para desistir aqui.',
    });
    setVersao((v) => v + 1);
  }

  async function desistir() {
    setExcluindo(true);
    const { error } = await api.DELETE('/privacidade/exclusao');
    setExcluindo(false);
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Não foi possível desistir agora', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: 'Exclusão desfeita', mensagem: 'A conta continua como estava.' },
    );
    setVersao((v) => v + 1);
  }

  async function excluir(evento: FormEvent) {
    evento.preventDefault();
    setExcluindo(true);
    const { error } = await api.POST('/privacidade/solicitacoes', { body: { tipo: 'EXCLUSAO_DADOS', senha } });
    setExcluindo(false);
    setSenha('');
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Pedido de exclusão não registrado', mensagem: mensagemDoErro(error) }
        : {
            tipo: 'info',
            titulo: 'Pedido de exclusão registrado',
            mensagem: 'A conta da empresa é encerrada pelo suporte, que confirma por e-mail em até 15 dias.',
          },
    );
  }

  return (
    <div className={embutida ? 'privacidade' : 'pagina'}>
      {!embutida && <h1>Privacidade</h1>}
      <p>Seus dados e consentimentos, conforme a LGPD.</p>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      <Cartao titulo="Termos e consentimentos">
        {lista === null ? (
          <p role="status">Carregando…</p>
        ) : (
          <ul className="privacidade__termos">
            {lista.map((c) => (
              <li key={c.termoId}>
                <label>
                  <input type="checkbox" checked={!!c.aceito} onChange={(e) => void alternar(c, e.target.checked)} />{' '}
                  <strong>{c.titulo}</strong> · versão {c.versao}
                  {c.obrigatorio ? ' · obrigatório' : ' · opcional'}
                  {c.dataAceite ? ` · aceito em ${data(c.dataAceite)}` : ''}
                </label>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao titulo="Seus dados" subtitulo="Cadastro da empresa, equipe, serviços e histórico em um arquivo JSON.">
        <div className="privacidade__acoes">
          <Botao variante="secundaria" carregando={exportando} onClick={() => void exportar()}>
            Exportar dados
          </Botao>
          <Botao variante="texto" onClick={() => void pedirCorrecao()}>
            Pedir correção de dados
          </Botao>
        </div>
      </Cartao>

      {ehEmpresa ? (
        <section className="privacidade__risco" aria-labelledby="zona-de-risco">
          <h2 id="zona-de-risco">Zona de risco</h2>
          {exclusao ? (
            <>
              <p>
                <strong>A conta será excluída em {data(exclusao.executarEm)}.</strong> Até lá tudo continua funcionando:
                agenda, equipe e pagamentos.
              </p>
              <Botao variante="secundaria" carregando={excluindo} onClick={() => void desistir()}>
                Desistir da exclusão
              </Botao>
            </>
          ) : (
            <>
              <p>
                Excluir a conta da empresa tira a empresa do app e da busca, cancela os agendamentos futuros e encerra o
                acesso da equipe. Há 30 dias para desistir.
              </p>
              <Botao variante="perigo" onClick={() => setConfirmando(true)}>
                Excluir a conta…
              </Botao>
            </>
          )}
        </section>
      ) : (
        <Cartao titulo="Excluir a conta" subtitulo="O suporte confirma e encerra a conta.">
          <form onSubmit={(e) => void excluir(e)} aria-label="Excluir a conta">
            <Campo rotulo="Senha para confirmar" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
            <Botao type="submit" variante="perigo" carregando={excluindo} disabled={!senha}>
              Pedir exclusão
            </Botao>
          </form>
        </Cartao>
      )}

      <Dialogo
        aberto={confirmando}
        titulo="Excluir a conta da empresa?"
        aoFechar={() => setConfirmando(false)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
            <Botao
              type="submit"
              form="form-exclusao"
              variante="perigo"
              carregando={excluindo}
              disabled={!senha || !nomeEmpresa || normal(nomeDigitado) !== normal(nomeEmpresa)}
            >
              Marcar a exclusão
            </Botao>
          </>
        }
      >
        <ul className="privacidade__consequencias">
          <li>A empresa sai do app e da busca, e os agendamentos futuros são cancelados.</li>
          <li>A equipe perde o acesso e os dados de contato são apagados.</li>
          <li>Atendimentos e pagamentos ficam guardados pelo prazo da lei.</li>
          <li>A exclusão acontece em 30 dias. Até lá, dá para desistir aqui ou pelo e-mail que enviamos.</li>
        </ul>
        {erroExclusao && <Alerta tipo="erro" titulo="Exclusão não marcada" mensagem={erroExclusao} />}
        <form id="form-exclusao" className="dialogo__campos" onSubmit={(e) => void agendarExclusao(e)} aria-label="Confirmar a exclusão">
          <Campo
            rotulo={`Digite ${nomeEmpresa || 'o nome da empresa'} para confirmar`}
            value={nomeDigitado}
            onChange={(e) => setNomeDigitado(e.target.value)}
            autoComplete="off"
            required
          />
          <Campo rotulo="Sua senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </form>
      </Dialogo>
    </div>
  );
}
