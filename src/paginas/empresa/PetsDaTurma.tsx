import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import { marcarMudanca } from '../../layout/EmJanela';
import { Alerta, Botao, Cartao } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';

type PetDaTurma = { petId: string; nome: string; desde: string };

/**
 * Os pets de uma turma da creche, com pôr e tirar. A diária do pet usa o horário da turma
 * naquele dia da semana e uma vaga dela; cada pet fica numa turma por empresa.
 */
export function PetsDaTurma({
  empresaId,
  recursoId,
  capacidade,
  podeEditar,
}: {
  empresaId: string;
  recursoId: string;
  capacidade: number;
  podeEditar: boolean;
}) {
  const [pets, setPets] = useState<PetDaTurma[] | null>(null);
  const [todos, setTodos] = useState<{ id: string; nome: string; tutorNome?: string }[]>([]);
  const [escolhido, setEscolhido] = useState('');
  const [versao, setVersao] = useState(0);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [mudando, setMudando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void Promise.all([
      api.GET('/recursos/{recursoId}/pets', { params: { path: { recursoId } } }),
      api.GET('/empresas/{empresaId}/pets-vinculados', { params: { path: { empresaId } } }),
    ]).then(([daTurma, vinculados]) => {
      if (!vivo) return;
      setPets(daTurma.data ?? []);
      setTodos((vinculados.data ?? []).map((p) => ({ id: p.id, nome: p.nome, tutorNome: p.tutorNome })));
    });
    return () => {
      vivo = false;
    };
  }, [recursoId, empresaId, versao]);

  async function definir(petId: string, turma: string | null, nome: string) {
    setMudando(true);
    setAviso(null);
    const { error } = await api.PUT('/empresas/{empresaId}/pets/{petId}/turma', {
      params: { path: { empresaId, petId } },
      body: { recursoId: turma },
    });
    setMudando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Não foi possível mudar a turma', mensagem: mensagemDoErro(error) });
      return;
    }
    setEscolhido('');
    // Ao fechar a janela, Hospedagem e creche mostra a turma com o pet novo, sem recarregar a página.
    marcarMudanca();
    setAviso({ tipo: 'sucesso', titulo: turma ? `${nome} entrou na turma` : `${nome} saiu da turma` });
    setVersao((v) => v + 1);
  }

  const naTurma = new Set((pets ?? []).map((p) => p.petId));
  const fora = todos.filter((p) => !naTurma.has(p.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  return (
    <Cartao
      titulo="Pets da turma"
      subtitulo={`${pets?.length ?? 0} ${pets?.length === 1 ? 'pet' : 'pets'} na turma · ${capacidade} ${capacidade === 1 ? 'vaga' : 'vagas'} por dia. A diária do pet usa o horário da turma no dia e uma vaga dela.`}
    >
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {podeEditar && (
        <div className="turma__por">
          <label className="admin__selecao">
            Pôr um pet na turma
            <select value={escolhido} onChange={(e) => setEscolhido(e.target.value)}>
              <option value="">Escolha o pet</option>
              {fora.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                  {p.tutorNome ? ` (${p.tutorNome})` : ''}
                </option>
              ))}
            </select>
          </label>
          <Botao
            disabled={!escolhido}
            carregando={mudando}
            onClick={() => void definir(escolhido, recursoId, fora.find((p) => p.id === escolhido)?.nome ?? 'O pet')}
          >
            Pôr na turma
          </Botao>
          <p className="campo__ajuda">Se o pet estava em outra turma, ele muda para esta.</p>
        </div>
      )}
      {pets === null ? (
        <p role="status">Carregando…</p>
      ) : pets.length === 0 ? (
        <p>Nenhum pet na turma ainda.</p>
      ) : (
        <ul className="perfil__lista turma__lista">
          {pets.map((p) => (
            <li key={p.petId} className="perfil__item-editavel">
              <Link to={`/pets/${p.petId}`}>{p.nome}</Link>
              {podeEditar && (
                <Botao variante="perigo-suave" disabled={mudando} onClick={() => void definir(p.petId, null, p.nome)} aria-label={`Tirar ${p.nome} da turma`}>
                  Tirar da turma
                </Botao>
              )}
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

/**
 * A turma do pet no perfil dele (só quando a empresa tem turmas): mostra e, com permissão,
 * troca ali mesmo. A diária da creche passa a usar o horário e a vaga da turma.
 */
export function TurmaDoPet({
  empresaId,
  petId,
  petNome,
  turma,
  podeEditar,
}: {
  empresaId: string;
  petId: string;
  petNome: string;
  turma?: { id: string; nome: string };
  podeEditar: boolean;
}) {
  const [turmas, setTurmas] = useState<{ id: string; nome: string }[]>([]);
  const [atual, setAtual] = useState(turma?.id ?? '');
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void api
      .GET('/empresas/{empresaId}/recursos', { params: { path: { empresaId } } })
      .then(({ data }) => {
        if (vivo) setTurmas((data ?? []).filter((r) => r.tipo === 'TURMA' && r.ativo !== false).map((r) => ({ id: r.id!, nome: r.nome })));
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [empresaId]);

  if (turmas.length === 0 && !turma) return null;

  async function mudar(recursoId: string) {
    const antes = atual;
    setAtual(recursoId);
    setErro(null);
    const { error } = await api.PUT('/empresas/{empresaId}/pets/{petId}/turma', {
      params: { path: { empresaId, petId } },
      body: { recursoId: recursoId || null },
    });
    if (error) {
      setAtual(antes);
      setErro(mensagemDoErro(error));
      return;
    }
    marcarMudanca();
  }

  return (
    <span className="pets__turma">
      {podeEditar && turmas.length > 0 ? (
        <label>
          Turma:{' '}
          <select value={atual} onChange={(e) => void mudar(e.target.value)} aria-label={`Turma de ${petNome}`}>
            <option value="">Sem turma</option>
            {turmas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          Turma: <strong>{turmas.find((t) => t.id === atual)?.nome ?? turma?.nome ?? 'sem turma'}</strong>
        </>
      )}
      {erro && <span className="campo__erro">{erro}</span>}
    </span>
  );
}
