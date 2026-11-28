import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { enviarArquivo } from '../../api/arquivos';
import { api } from '../../api/cliente';
import { Alerta, Botao, Campo, Cartao, Icone } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import { ComprovanteConsentimento } from './ComprovanteConsentimento';
import '../admin/admin.css';
import './clientes.css';

type Meio = 'LINK_DIGITAL' | 'ASSINATURA_PRESENCIAL';

/** Aviso que a lista de clientes mostra ao voltar. */
export type AvisoCliente = { tipo: 'sucesso' | 'erro' | 'alerta'; titulo: string; mensagem?: string };

/**
 * Cadastrar cliente (UC-21, RN41, ADR-010) numa tela própria, com Voltar: nome, contato e o
 * consentimento, por link digital ou por termo assinado no balcão.
 */
export function NovoCliente() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const navegar = useNavigate();
  const [form, setForm] = useState({ nome: '', cpf: '', telefone: '', email: '', observacoes: '' });
  const [meio, setMeio] = useState<Meio>('LINK_DIGITAL');
  const [termo, setTermo] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<{ titulo: string; mensagem?: string } | null>(null);
  const [baixandoTermo, setBaixandoTermo] = useState(false);
  const [nomeEmpresa, setNomeEmpresa] = useState('a empresa');

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api
      .GET('/empresas/{empresaId}', { params: { path: { empresaId } } })
      .then(({ data }) => {
        if (ativo && data?.nomeFantasia) setNomeEmpresa(data.nomeFantasia);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [empresaId]);
  const [comprovante, setComprovante] = useState<{ cliente: string; link: string; dataHora: string; termoEnviado: boolean } | null>(
    null,
  );

  /** UC-21 passo 5: abre o termo vigente em PDF, já com o nome e o CPF digitados, para imprimir. */
  async function imprimirTermo() {
    setBaixandoTermo(true);
    const { data, error } = await api.GET('/empresas/{empresaId}/clientes/termo-impressao', {
      params: {
        path: { empresaId },
        query: { ...(form.nome.trim() ? { nome: form.nome.trim() } : {}), ...(form.cpf.trim() ? { cpf: form.cpf.trim() } : {}) },
      },
      headers: { Accept: 'application/pdf' },
      parseAs: 'blob',
    });
    setBaixandoTermo(false);
    if (error || !data) {
      setErro({ titulo: 'Não foi possível gerar o termo', mensagem: mensagemDoErro(error) });
      return;
    }
    const url = URL.createObjectURL(data as Blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  const voltarComAviso = (aviso: AvisoCliente) => void navegar('/clientes', { state: { avisoCliente: aviso } });

  async function cadastrar(evento: FormEvent) {
    evento.preventDefault();
    if (meio === 'ASSINATURA_PRESENCIAL' && !termo) {
      setErro({ titulo: 'Anexe o termo assinado', mensagem: 'Escolha o PDF ou a foto do termo que o cliente assinou.' });
      return;
    }
    setSalvando(true);
    setErro(null);
    const { data, error } = await api.POST('/empresas/{empresaId}/clientes', {
      params: { path: { empresaId } },
      body: {
        nome: form.nome,
        meioConsentimento: meio,
        ...(form.cpf ? { cpf: form.cpf } : {}),
        ...(form.telefone ? { telefone: form.telefone } : {}),
        ...(form.email ? { email: form.email } : {}),
        ...(form.observacoes ? { observacoes: form.observacoes } : {}),
        ...(meio === 'ASSINATURA_PRESENCIAL' && termo
          ? { evidenciaArquivo: { nomeArquivo: termo.name, tamanhoBytes: Math.max(1, termo.size) } }
          : {}),
      },
    });
    const termoEnviado = !(!error && data?.urlEnvioTermo && termo && !(await enviarArquivo(data.urlEnvioTermo, termo)));
    setSalvando(false);
    if (error) {
      setErro({ titulo: 'Cliente não cadastrado', mensagem: mensagemDoErro(error) });
      return;
    }
    // UC-21 passo 9: no balcão, o comprovante com o QR de revogação aparece na hora.
    if (data?.linkRevogacao) {
      setComprovante({
        cliente: data.nome ?? form.nome,
        link: data.linkRevogacao,
        dataHora: new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
        termoEnviado,
      });
      return;
    }
    if (!termoEnviado && data) {
      voltarComAviso({
        tipo: 'alerta',
        titulo: `${data.nome} cadastrado, mas o termo não foi enviado`,
        mensagem: 'Use "Anexar termo" na lista para enviar a cópia de novo.',
      });
      return;
    }
    voltarComAviso(
      data?.consentimento === 'VIGENTE'
        ? { tipo: 'sucesso', titulo: `${data.nome} cadastrado`, mensagem: 'O consentimento está vigente.' }
        : {
            tipo: 'alerta',
            titulo: 'Pré-cadastro aguardando o aceite',
            mensagem:
              'Enviamos o link do termo ao contato do cliente. Até ele concordar, o cadastro guarda só nome e contato e é excluído em 7 dias.',
          },
    );
  }

  if (comprovante) {
    return (
      <div className="pagina pagina--formulario">
        <h1>Cliente cadastrado</h1>
        <Alerta
          tipo={comprovante.termoEnviado ? 'sucesso' : 'alerta'}
          titulo={`${comprovante.cliente} cadastrado com o consentimento vigente`}
          mensagem={
            comprovante.termoEnviado
              ? 'A cópia do termo assinado ficou anexada.'
              : 'A cópia do termo não foi enviada. Use "Anexar termo" na lista para enviar de novo.'
          }
        />
        <ComprovanteConsentimento
          cliente={comprovante.cliente}
          empresa={nomeEmpresa}
          link={comprovante.link}
          dataHora={comprovante.dataHora}
        />
        <p className="admin__acoes">
          <Link className="botao-link botao-link--primaria" to="/clientes">
            Voltar para os clientes
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="pagina pagina--formulario">
      <p>
        <Link className="botao-link botao-link--discreto" to="/clientes">
          <Icone nome="arrow-left" tamanho={18} />
          Voltar para os clientes
        </Link>
      </p>
      <h1>Novo cliente</h1>
      {erro && <Alerta tipo="erro" titulo={erro.titulo} mensagem={erro.mensagem} />}
      <Cartao titulo="Dados do cliente" subtitulo="O cliente precisa consentir com o termo da empresa.">
        <form className="admin__formulario" onSubmit={(e) => void cadastrar(e)} aria-label="Novo cliente">
          <Campo rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
          <Campo rotulo="E-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Campo rotulo="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
          <Campo rotulo="CPF (opcional)" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
          <fieldset className="admin__eventos">
            <legend>Consentimento</legend>
            <label>
              <input type="radio" name="meio" checked={meio === 'LINK_DIGITAL'} onChange={() => setMeio('LINK_DIGITAL')} />
              Enviar o link do termo ao cliente
            </label>
            <label>
              <input
                type="radio"
                name="meio"
                checked={meio === 'ASSINATURA_PRESENCIAL'}
                onChange={() => setMeio('ASSINATURA_PRESENCIAL')}
              />
              O cliente assinou o termo no balcão
            </label>
          </fieldset>
          {meio === 'ASSINATURA_PRESENCIAL' && (
            <div className="clientes__termo">
              <p>Imprima o termo, colha a assinatura do cliente e anexe a cópia (foto ou PDF).</p>
              <Botao variante="secundaria" carregando={baixandoTermo} onClick={() => void imprimirTermo()}>
                Imprimir o termo
              </Botao>
            </div>
          )}
          {meio === 'ASSINATURA_PRESENCIAL' && (
            <label className="admin__selecao">
              Termo assinado (PDF ou foto, até 10 MB)
              <input type="file" accept="application/pdf,image/*" onChange={(e) => setTermo(e.target.files?.[0] ?? null)} />
            </label>
          )}
          <div className="admin__acoes">
            <Botao type="submit" carregando={salvando}>
              Cadastrar cliente
            </Botao>
            <Link className="botao-link botao-link--discreto" to="/clientes">
              Cancelar
            </Link>
          </div>
        </form>
      </Cartao>
    </div>
  );
}
