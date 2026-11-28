import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Icone } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import '../admin/admin.css';

type Perfil = components['schemas']['PerfilDaEmpresa'];

/** Convidar funcionário (UC-19) numa tela própria, com Voltar: a pessoa cria a senha pelo e-mail. */
export function ConvidarFuncionario() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const navegar = useNavigate();
  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [form, setForm] = useState({ nome: '', cpf: '', email: '', cargo: '', perfilId: '' });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api.GET('/empresas/{empresaId}/perfis', { params: { path: { empresaId } } }).then(({ data }) => {
      if (ativo) setPerfis(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId]);

  async function convidar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    const { data, error } = await api.POST('/empresas/{empresaId}/funcionarios', {
      params: { path: { empresaId } },
      body: {
        nome: form.nome,
        cpf: form.cpf.replace(/\D/g, ''),
        email: form.email,
        cargo: form.cargo || undefined,
        perfilId: form.perfilId,
      },
    });
    setSalvando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    void navegar('/funcionarios', {
      state: {
        aviso: {
          tipo: 'sucesso',
          titulo: `Convite enviado para ${data?.email ?? form.email}`,
          mensagem: 'O acesso começa quando a pessoa criar a senha pelo link do e-mail.',
        },
      },
    });
  }

  return (
    <div className="pagina pagina--formulario">
      <p>
        <Link className="botao-link botao-link--discreto" to="/funcionarios">
          <Icone nome="arrow-left" tamanho={18} />
          Voltar para a equipe
        </Link>
      </p>
      <h1>Convidar funcionário</h1>
      {erro && <Alerta tipo="erro" titulo="Funcionário não cadastrado" mensagem={erro} />}
      <Cartao titulo="Dados do funcionário" subtitulo="A pessoa recebe um convite por e-mail para criar a senha.">
        <form className="admin__formulario" onSubmit={(e) => void convidar(e)} aria-label="Novo funcionário">
          <Campo rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
          <Campo
            rotulo="CPF"
            inputMode="numeric"
            ajuda="Só os números."
            value={form.cpf}
            onChange={(e) => setForm({ ...form, cpf: e.target.value })}
            required
          />
          <Campo rotulo="E-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <Campo rotulo="Cargo (opcional)" value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} />
          <label className="admin__selecao">
            Perfil de acesso
            <select value={form.perfilId} onChange={(e) => setForm({ ...form, perfilId: e.target.value })} required>
              <option value="">Escolha</option>
              {perfis.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                  {p.descricao ? ` · ${p.descricao}` : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="admin__acoes">
            <Botao type="submit" carregando={salvando}>
              Enviar convite
            </Botao>
            <Link className="botao-link botao-link--discreto" to="/funcionarios">
              Cancelar
            </Link>
          </div>
        </form>
      </Cartao>
    </div>
  );
}
