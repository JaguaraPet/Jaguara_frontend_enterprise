import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Dialogo, Icone } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/admin.css';
import '../admin/logs.css';
import { AbasDoGrupo } from './AbasDoGrupo';

type Funcionario = components['schemas']['Funcionario'];
type Perfil = components['schemas']['PerfilDaEmpresa'];
type Aviso = { tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string };

const situacao = (f: Funcionario) => (!f.ativo ? 'Desligado' : f.pendente ? 'Convite enviado' : 'Ativo');

/** Equipe da empresa (UC-19), correção de nome e cargo (FA01) e troca de perfil (UC-16, RN20, RN23). */
export function Funcionarios() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeEditar = usuario?.permissoes.includes('funcionario:editar') ?? false;
  const [lista, setLista] = useState<Funcionario[] | null>(null);
  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [desligando, setDesligando] = useState<Funcionario | null>(null);
  const avisoDaVolta = (useLocation().state as { aviso?: Aviso } | null)?.aviso ?? null;
  const [aviso, setAviso] = useState<Aviso | null>(avisoDaVolta);
  const [versao, setVersao] = useState(0);
  const [editando, setEditando] = useState<Funcionario | null>(null);
  const [dados, setDados] = useState({ nome: '', cargo: '' });
  const [erroEdicao, setErroEdicao] = useState<string | null>(null);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/funcionarios', caminho),
      api.GET('/empresas/{empresaId}/perfis', caminho),
    ]).then(([f, p]) => {
      if (!ativo) return;
      setLista(f.data ?? []);
      setPerfis(p.data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, versao]);

  async function trocarPerfil(f: Funcionario, novo: string) {
    const { error } = await api.PATCH('/funcionarios/{funcionarioId}', {
      params: { path: { funcionarioId: f.id! } },
      body: { perfilId: novo },
    });
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Perfil não alterado', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: `Perfil de ${f.nome} alterado`, mensagem: 'Vale a partir do próximo acesso.' },
    );
    setVersao((v) => v + 1);
  }

  function abrirEdicao(f: Funcionario) {
    setEditando(f);
    setDados({ nome: f.nome ?? '', cargo: f.cargo ?? '' });
    setErroEdicao(null);
  }

  async function salvarEdicao(evento: FormEvent) {
    evento.preventDefault();
    if (!editando) return;
    setSalvando(true);
    const { error } = await api.PATCH('/funcionarios/{funcionarioId}', {
      params: { path: { funcionarioId: editando.id! } },
      body: { nome: dados.nome, cargo: dados.cargo },
    });
    setSalvando(false);
    if (error) {
      setErroEdicao(mensagemDoErro(error));
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `Dados de ${dados.nome.trim()} alterados` });
    setEditando(null);
    setVersao((v) => v + 1);
  }

  async function confirmarDesligamento() {
    if (!desligando) return;
    const { error } = await api.DELETE('/funcionarios/{funcionarioId}', {
      params: { path: { funcionarioId: desligando.id! } },
    });
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Funcionário não desligado', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: `${desligando.nome} foi desligado`, mensagem: 'Todos os acessos foram encerrados.' },
    );
    setDesligando(null);
    setVersao((v) => v + 1);
  }

  const paginas = usePaginacao(lista ?? [], 20);

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho pagina__cabecalho--grupo">
        <h1>Equipe</h1>
        {podeEditar && (
          <Link className="botao-link botao-link--primaria" to="/funcionarios/convidar">
            <Icone nome="plus" tamanho={18} />
            Convidar funcionário
          </Link>
        )}
      </div>
      <AbasDoGrupo grupo="equipe" />
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      <Dialogo
        aberto={!!desligando}
        titulo={`Desligar ${desligando?.nome ?? ''}?`}
        aoFechar={() => setDesligando(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setDesligando(null)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" onClick={() => void confirmarDesligamento()}>
              Confirmar desligamento
            </Botao>
          </>
        }
      >
        <p>A pessoa perde o acesso na hora e as sessões abertas são encerradas.</p>
      </Dialogo>

      {lista === null ? (
        <p role="status">Carregando…</p>
      ) : lista.length === 0 ? (
        <Alerta tipo="info" titulo="Nenhum funcionário cadastrado" />
      ) : (
        <div className="logs__tabela preenche preenche--rola" role="region" aria-label="Equipe" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">E-mail</th>
                <th scope="col">Cargo</th>
                <th scope="col">Perfil</th>
                <th scope="col">Situação</th>
                {podeEditar && <th scope="col">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {paginas.itens.map((f) => (
                <tr key={f.id}>
                  <td>{f.nome}</td>
                  <td>{f.email}</td>
                  <td>{f.cargo || '-'}</td>
                  <td>
                    {podeEditar && f.ativo ? (
                      <select
                        aria-label={`Perfil de ${f.nome}`}
                        value={f.perfilId}
                        onChange={(e) => void trocarPerfil(f, e.target.value)}
                      >
                        {perfis.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nome}
                          </option>
                        ))}
                      </select>
                    ) : (
                      f.perfil
                    )}
                  </td>
                  <td>{situacao(f)}</td>
                  {podeEditar && (
                    <td className="admin__acoes">
                      {f.ativo && (
                        <>
                          <Botao variante="texto" onClick={() => abrirEdicao(f)} aria-label={`Alterar ${f.nome}`}>
                            Alterar
                          </Botao>
                          <Botao variante="perigo-suave" onClick={() => setDesligando(f)} aria-label={`Desligar ${f.nome}`}>
                            Desligar
                          </Botao>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Paginacao
        pagina={paginas.pagina}
        total={paginas.total}
        quantidade={paginas.quantidade}
        aoMudar={paginas.setPagina}
        rotulo="Páginas da equipe"
      />

      <Dialogo
        aberto={!!editando}
        titulo={`Alterar ${editando?.nome ?? 'funcionário'}`}
        aoFechar={() => setEditando(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setEditando(null)}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-funcionario" carregando={salvando}>
              Salvar
            </Botao>
          </>
        }
      >
        {erroEdicao && <Alerta tipo="erro" titulo="Dados não alterados" mensagem={erroEdicao} />}
        <form id="form-funcionario" className="dialogo__campos" onSubmit={(e) => void salvarEdicao(e)} aria-label="Dados do funcionário">
          <Campo rotulo="Nome" value={dados.nome} onChange={(e) => setDados({ ...dados, nome: e.target.value })} required />
          <Campo rotulo="Cargo (opcional)" value={dados.cargo} onChange={(e) => setDados({ ...dados, cargo: e.target.value })} />
        </form>
        <p>O e-mail e o CPF não mudam. O perfil de acesso muda direto na lista.</p>
      </Dialogo>
    </div>
  );
}
