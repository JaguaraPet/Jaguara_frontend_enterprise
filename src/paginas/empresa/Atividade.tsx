import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Campo } from '../../componentes';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/logs.css';
import { AbasDoGrupo } from './AbasDoGrupo';

type Item = components['schemas']['ItemAtividade'];

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });

/** Atividade da equipe: quem fez o quê na Enterprise e quando, com filtro por pessoa e período. */
export function Atividade() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const [itens, setItens] = useState<Item[] | null>(null);
  const [pessoas, setPessoas] = useState<{ id: string; nome: string }[]>([]);
  const [autorId, setAutorId] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api
      .GET('/empresas/{empresaId}/atividade', {
        params: {
          path: { empresaId },
          query: { autorId: autorId || undefined, de: de || undefined, ate: ate || undefined },
        },
      })
      .then(({ data, error }) => {
        if (!ativo) return;
        setErro(!!error);
        setItens(data?.itens ?? []);
        if (data && !autorId) setPessoas(data.pessoas);
      });
    return () => {
      ativo = false;
    };
  }, [empresaId, autorId, de, ate]);

  const termo = busca.trim().toLowerCase();
  const filtrados = (itens ?? []).filter(
    (i) => !termo || i.descricao.toLowerCase().includes(termo) || i.autorNome.toLowerCase().includes(termo),
  );
  const paginas = usePaginacao(filtrados, 25);

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho pagina__cabecalho--grupo">
        <h1>Equipe</h1>
      </div>
      <AbasDoGrupo grupo="equipe" />
      <p className="pagina__descricao">Quem fez o quê no Jaguara Enterprise, com data e hora.</p>
      <div className="filtros">
        <label>
          Pessoa
          <select value={autorId} onChange={(e) => setAutorId(e.target.value)}>
            <option value="">Todas</option>
            {pessoas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <Campo rotulo="De" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        <Campo rotulo="Até" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        <Campo rotulo="Buscar na atividade" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      {erro && <Alerta tipo="erro" titulo="Não foi possível carregar a atividade" />}
      {itens === null ? (
        <p role="status">Carregando…</p>
      ) : filtrados.length === 0 ? (
        <Alerta tipo="info" titulo="Nenhuma atividade no filtro" />
      ) : (
        <div className="logs__tabela preenche preenche--rola" role="region" aria-label="Atividade da equipe" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Quando</th>
                <th scope="col">Quem</th>
                <th scope="col">O que fez</th>
              </tr>
            </thead>
            <tbody>
              {paginas.itens.map((i) => (
                <tr key={i.id}>
                  <td>{dataHora(i.dataHora)}</td>
                  <td>{i.autorNome}</td>
                  <td>{i.descricao}</td>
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
        rotulo="Páginas da atividade"
      />
    </div>
  );
}
