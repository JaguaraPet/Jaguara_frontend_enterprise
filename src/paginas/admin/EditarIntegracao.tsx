import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Dialogo, Icone } from '../../componentes';
import { mensagemDoErro } from './erros';
import { TIPOS_INTEGRACAO } from './itensIntegracao';
import './admin.css';

type Integracao = components['schemas']['Integracao'];
type Tipo = NonNullable<Integracao['tipo']>;

/**
 * Cadastrar, alterar e excluir uma integração (UC-27, RN33) numa tela própria. As credenciais são
 * gravadas cifradas e nunca aparecem: em branco na alteração, continuam as mesmas.
 */
export function EditarIntegracao() {
  const { integracaoId } = useParams();
  const nova = !integracaoId;
  const navegar = useNavigate();
  const [atual, setAtual] = useState<Integracao | null>(null);
  const [naoAchou, setNaoAchou] = useState(false);
  const [form, setForm] = useState({ nome: '', tipo: 'CALENDARIO' as Tipo, endpointUrl: '', credenciais: '', parametros: '' });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    if (nova) return;
    let ativo = true;
    void api.GET('/admin/integracoes').then(({ data }) => {
      if (!ativo) return;
      const i = (data ?? []).find((x) => x.id === integracaoId);
      if (!i) {
        setNaoAchou(true);
        return;
      }
      setAtual(i);
      setForm({ nome: i.nome ?? '', tipo: i.tipo ?? 'OUTRA', endpointUrl: i.endpointUrl ?? '', credenciais: '', parametros: i.parametros ?? '' });
    });
    return () => {
      ativo = false;
    };
  }, [nova, integracaoId]);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    const { error } = nova
      ? await api.POST('/admin/integracoes', {
          body: {
            nome: form.nome,
            tipo: form.tipo,
            endpointUrl: form.endpointUrl,
            credenciais: form.credenciais,
            ...(form.parametros.trim() ? { parametros: form.parametros } : {}),
          },
        })
      : await api.PATCH('/admin/integracoes/{integracaoId}', {
          params: { path: { integracaoId: integracaoId! } },
          body: {
            nome: form.nome,
            endpointUrl: form.endpointUrl,
            parametros: form.parametros,
            ...(form.credenciais ? { credenciais: form.credenciais } : {}),
          },
        });
    setSalvando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    void navegar('/admin/integracoes', {
      state: {
        aviso: nova
          ? { tipo: 'sucesso', titulo: 'Integração salva', mensagem: 'As credenciais foram guardadas cifradas.' }
          : { tipo: 'sucesso', titulo: `Integração ${form.nome.trim()} alterada` },
      },
    });
  }

  async function excluir() {
    setSalvando(true);
    const { error } = await api.DELETE('/admin/integracoes/{integracaoId}', {
      params: { path: { integracaoId: integracaoId! } },
    });
    setSalvando(false);
    setConfirmando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    void navegar('/admin/integracoes', { state: { aviso: { tipo: 'sucesso', titulo: `Integração ${atual?.nome ?? ''} excluída` } } });
  }

  const voltar = (
    <p>
      <Link className="botao-link botao-link--discreto" to="/admin/integracoes">
        <Icone nome="arrow-left" tamanho={18} />
        Voltar para as integrações
      </Link>
    </p>
  );

  if (naoAchou) {
    return (
      <div className="pagina pagina--formulario">
        {voltar}
        <Alerta tipo="erro" titulo="Integração não encontrada" mensagem="Ela pode ter sido excluída." />
      </div>
    );
  }

  return (
    <div className="pagina pagina--formulario">
      {voltar}
      <h1>{nova ? 'Nova integração' : 'Alterar integração'}</h1>
      {erro && <Alerta tipo="erro" titulo={nova ? 'Integração não salva' : 'Não foi possível concluir'} mensagem={erro} />}
      {!nova && !atual ? (
        <p role="status">Carregando…</p>
      ) : (
        <Cartao titulo="Dados da integração" subtitulo="Use o endereço HTTPS do provedor e a chave de acesso.">
          <form className="admin__formulario" onSubmit={(e) => void salvar(e)} aria-label="Integração">
            <Campo rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
            <label className="admin__selecao">
              Tipo
              <select value={form.tipo} disabled={!nova} onChange={(e) => setForm({ ...form, tipo: e.target.value as Tipo })}>
                {TIPOS_INTEGRACAO.map((t) => (
                  <option key={t.valor} value={t.valor}>
                    {t.rotulo}
                  </option>
                ))}
              </select>
            </label>
            <Campo
              rotulo="Endereço do serviço"
              type="url"
              placeholder="https://"
              value={form.endpointUrl}
              onChange={(e) => setForm({ ...form, endpointUrl: e.target.value })}
              required
            />
            <Campo
              rotulo="Credenciais"
              type="password"
              autoComplete="off"
              ajuda={nova ? 'Guardadas cifradas; depois de salvar, não aparecem mais.' : 'Em branco, continuam as mesmas. Preencha só para trocar.'}
              value={form.credenciais}
              onChange={(e) => setForm({ ...form, credenciais: e.target.value })}
              required={nova}
            />
            <Campo
              rotulo="Parâmetros (opcional)"
              value={form.parametros}
              onChange={(e) => setForm({ ...form, parametros: e.target.value })}
            />
            <div className="admin__acoes">
              <Botao type="submit" carregando={salvando}>
                {nova ? 'Salvar integração' : 'Salvar alteração'}
              </Botao>
              <Link className="botao-link botao-link--discreto" to="/admin/integracoes">
                Cancelar
              </Link>
            </div>
          </form>
        </Cartao>
      )}

      {!nova && atual && (
        <Cartao titulo="Excluir integração" subtitulo="Só dá para excluir quando nenhum webhook está ligado a ela.">
          <Botao variante="perigo" onClick={() => setConfirmando(true)}>
            Excluir integração
          </Botao>
        </Cartao>
      )}

      <Dialogo
        aberto={confirmando}
        titulo={`Excluir ${atual?.nome ?? 'a integração'}?`}
        aoFechar={() => setConfirmando(false)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" carregando={salvando} onClick={() => void excluir()}>
              Excluir
            </Botao>
          </>
        }
      >
        <p>O Jaguara para de usar este serviço e as credenciais guardadas são apagadas.</p>
      </Dialogo>
    </div>
  );
}
