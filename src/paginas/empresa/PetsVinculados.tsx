import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Campo, Icone } from '../../componentes';
import type { NomeIcone } from '../../componentes';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/logs.css';
import { SECAO } from './pets';
import './pets.css';

type Pet = components['schemas']['PetVinculado'];
type Motivo = Pet['motivos'][number];

const FILTRO_MOTIVO: Record<Motivo | '', string> = {
  '': 'Todos',
  COMPARTILHAMENTO: 'Compartilhados',
  AGENDAMENTO: 'Com agendamento',
  CLIENTE: 'Clientes',
};

/** Por que o pet aparece aqui, em etiqueta curta no cartão. */
const MOTIVO_CURTO: Record<Motivo, string> = {
  COMPARTILHAMENTO: 'Compartilhado',
  AGENDAMENTO: 'Agendamento',
  CLIENTE: 'Cliente',
};

/** Ícone de cada vínculo, ao lado do nome dele. */
const ICONE_MOTIVO: Record<Motivo, NomeIcone> = {
  COMPARTILHAMENTO: 'shield-account-outline',
  AGENDAMENTO: 'calendar-month-outline',
  CLIENTE: 'storefront-outline',
};

/** Pets vinculados à empresa (UC-20, RN24): só os compartilhados, agendados ou de clientes. */
export function PetsVinculados() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [erro, setErro] = useState(false);
  const local = useLocation();
  // Vindo da lista de clientes (/pets?busca=Nome), já abre filtrando pelos pets do tutor.
  const [busca, setBusca] = useState(() => new URLSearchParams(local.search).get('busca') ?? '');
  const [motivo, setMotivo] = useState<Motivo | ''>('');
  // Volta da tela de cadastro com a mensagem do pet cadastrado.
  const aviso = (local.state as { aviso?: string } | null)?.aviso;
  const podeCadastrar = usuario?.permissoes.includes('cliente:editar') ?? false;

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api.GET('/empresas/{empresaId}/pets-vinculados', { params: { path: { empresaId } } }).then(({ data, error }) => {
      if (!ativo) return;
      setErro(!!error);
      setPets(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId]);

  const termo = busca.trim().toLowerCase();
  const visiveis = (pets ?? []).filter(
    (p) =>
      (!motivo || p.motivos.includes(motivo)) &&
      (!termo ||
        p.nome.toLowerCase().includes(termo) ||
        p.raca.toLowerCase().includes(termo) ||
        p.especie.toLowerCase().includes(termo) ||
        (p.tutorNome ?? '').toLowerCase().includes(termo)),
  );
  const paginas = usePaginacao(
    [...visiveis].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    48,
  );

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <div>
          <h1>Pets</h1>
          <p className="pagina__descricao">
            Os pets compartilhados pelos tutores, os que têm agendamento e os de clientes cadastrados. Cada um mostra só
            o que o tutor liberou.
          </p>
        </div>
        {podeCadastrar && (
          <Link className="botao-link botao-link--primaria" to="/pets/novo">
            + Cadastrar pet
          </Link>
        )}
      </div>
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}
      <div className="filtros">
        <Campo rotulo="Buscar por pet, raça ou tutor" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="filtros__chips" role="group" aria-label="Filtrar por vínculo">
          {(['', 'COMPARTILHAMENTO', 'AGENDAMENTO', 'CLIENTE'] as const).map((m) => (
            <button
              key={m || 'todos'}
              type="button"
              className="filtros__chip"
              aria-pressed={motivo === m}
              onClick={() => setMotivo(m)}
            >
              {FILTRO_MOTIVO[m]}
            </button>
          ))}
        </div>
      </div>
      {erro && <Alerta tipo="erro" titulo="Não foi possível carregar os pets" />}
      {pets === null ? (
        <p role="status">Carregando…</p>
      ) : visiveis.length === 0 ? (
        <Alerta tipo="info" titulo={pets.length === 0 ? 'Nenhum pet vinculado ainda' : 'Nenhum pet encontrado'} />
      ) : (
        <ul className="pets__lista preenche preenche--rola">
          {paginas.itens.map((p) => (
            <li key={p.id}>
              <Link
                to={`/pets/${p.id}`}
                className="pets__cartao"
              >
                {p.fotoUrl ? (
                  <img className="pets__avatar" src={p.fotoUrl} alt="" />
                ) : (
                  <span className="pets__avatar pets__avatar--vazio" aria-hidden="true">
                    <Icone nome="paw" tamanho={20} />
                  </span>
                )}
                <span className="pets__dados">
                  <span className="pets__titulo">
                    <strong className="pets__nome">{p.nome}</strong>
                    <span className={`pets__sexo pets__sexo--${p.sexo === 'FEMEA' ? 'femea' : 'macho'}`}>
                      <Icone nome={p.sexo === 'FEMEA' ? 'gender-female' : 'gender-male'} tamanho={14} />
                      {p.sexo === 'FEMEA' ? 'Fêmea' : 'Macho'}
                    </span>
                  </span>
                  <span className="pets__linha">
                    {p.especie} · {p.raca}
                    {p.idade !== undefined ? ` · ${p.idade === 0 ? 'menos de 1 ano' : `${p.idade} ${p.idade === 1 ? 'ano' : 'anos'}`}` : ''}
                  </span>
                  {p.tutorNome && (
                    <span className="pets__linha pets__linha--tutor">
                      <Icone nome="account-outline" tamanho={14} /> {p.tutorNome}
                    </span>
                  )}
                  <span className="pets__linha pets__linha--secoes">
                    {p.secoes.length === 0 ? 'Só o perfil básico' : `Vê: ${p.secoes.map((s) => SECAO[s] ?? s).join(', ')}`}
                  </span>
                  <span className="pets__motivos">
                    {p.motivos.map((m) => (
                      <span key={m} className="pets__motivo">
                        <Icone nome={ICONE_MOTIVO[m]} tamanho={13} />
                        {MOTIVO_CURTO[m]}
                      </span>
                    ))}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Paginacao
        pagina={paginas.pagina}
        total={paginas.total}
        quantidade={paginas.quantidade}
        aoMudar={paginas.setPagina}
        rotulo="Páginas de pets"
      />
    </div>
  );
}
