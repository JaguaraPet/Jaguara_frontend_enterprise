import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Icone } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import '../admin/admin.css';
import './clientes.css';

type Cliente = components['schemas']['Cliente'];

/**
 * Corrigir os dados de um cliente já cadastrado (UC-21), numa tela própria com Voltar. O CPF
 * não muda; observações só com o consentimento vigente (RN41).
 */
export function EditarCliente() {
  const { clienteId } = useParams();
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const navegar = useNavigate();
  const [atual, setAtual] = useState<Cliente | null>(null);
  const [naoAchou, setNaoAchou] = useState(false);
  const [form, setForm] = useState({ nome: '', email: '', telefone: '', observacoes: '' });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api.GET('/empresas/{empresaId}/clientes', { params: { path: { empresaId } } }).then(({ data }) => {
      if (!ativo) return;
      const c = (data ?? []).find((x) => x.id === clienteId);
      if (!c || !c.ativo) {
        setNaoAchou(true);
        return;
      }
      setAtual(c);
      setForm({ nome: c.nome ?? '', email: c.email ?? '', telefone: c.telefone ?? '', observacoes: c.observacoes ?? '' });
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, clienteId]);

  const vigente = atual?.consentimento === 'VIGENTE';

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    const { data, error } = await api.PATCH('/empresas/{empresaId}/clientes/{clienteId}', {
      params: { path: { empresaId, clienteId: clienteId! } },
      body: {
        nome: form.nome,
        email: form.email,
        telefone: form.telefone,
        ...(vigente ? { observacoes: form.observacoes } : {}),
      },
    });
    setSalvando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    void navegar('/clientes', { state: { aviso: `Dados de ${data?.nome ?? form.nome} alterados` } });
  }

  const voltar = (
    <p>
      <Link className="botao-link botao-link--discreto" to="/clientes">
        <Icone nome="arrow-left" tamanho={18} />
        Voltar para os clientes
      </Link>
    </p>
  );

  if (naoAchou) {
    return (
      <div className="pagina pagina--formulario">
        {voltar}
        <Alerta tipo="erro" titulo="Cliente não encontrado" mensagem="Ele pode ter revogado o consentimento." />
      </div>
    );
  }

  return (
    <div className="pagina pagina--formulario">
      {voltar}
      <h1>Alterar dados do cliente</h1>
      {erro && <Alerta tipo="erro" titulo="Dados não alterados" mensagem={erro} />}
      {!atual ? (
        <p role="status">Carregando…</p>
      ) : (
        <Cartao
          titulo={`${atual.codigo ?? ''} · ${atual.nome ?? ''}`}
          subtitulo={
            atual.possuiConta
              ? 'O cliente tem conta no app: aqui muda só o cadastro da empresa, não a conta dele.'
              : 'Corrija nome e contato. O CPF não muda.'
          }
        >
          <form className="admin__formulario" onSubmit={(e) => void salvar(e)} aria-label="Dados do cliente">
            <Campo rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
            <Campo
              rotulo="E-mail"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required={!vigente}
              ajuda={vigente ? undefined : 'Enquanto o cliente não aceita o termo, o e-mail é obrigatório.'}
            />
            <Campo rotulo="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
            {atual.cpf && <Campo rotulo="CPF" value={atual.cpf} disabled ajuda="O CPF identifica o cliente e não muda." />}
            {vigente ? (
              <label className="admin__selecao clientes__observacoes">
                Observações
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={form.observacoes}
                  onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                />
              </label>
            ) : (
              <p className="clientes__nota">Observações só depois que o cliente aceitar o termo (RN41).</p>
            )}
            <div className="admin__acoes">
              <Botao type="submit" carregando={salvando}>
                Salvar alteração
              </Botao>
              <Link className="botao-link botao-link--discreto" to="/clientes">
                Cancelar
              </Link>
            </div>
          </form>
        </Cartao>
      )}
    </div>
  );
}
