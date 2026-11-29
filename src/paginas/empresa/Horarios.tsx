import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import { Alerta } from '../../componentes';
import { Abas } from '../../componentes/Abas';
import { HorariosDoDono } from './HorariosDoDono';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/admin.css';
import './horarios.css';

interface Opcao {
  id: string;
  nome: string;
}

type Parte = 'profissionais' | 'recursos';

/**
 * Horários de atuação dos profissionais e recursos (UC-24, RN29), em duas abas: as pessoas da
 * equipe e as salas, baias e equipamentos. Cada aba lembra quem estava escolhido.
 */
export function Horarios() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeEditar = usuario?.permissoes.includes('recurso:editar') ?? false;
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [recursos, setRecursos] = useState<Opcao[]>([]);
  const [carregou, setCarregou] = useState(false);
  const [parte, setParte] = useState<Parte>('profissionais');
  const [escolhido, setEscolhido] = useState<Record<Parte, string>>({ profissionais: '', recursos: '' });

  useEffect(() => {
    if (!empresaId) return;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/funcionarios', caminho),
      api.GET('/empresas/{empresaId}/recursos', caminho),
    ]).then(([f, r]) => {
      const pessoas = (f.data ?? []).filter((p) => p.ativo !== false).map((p) => ({ id: p.id!, nome: p.nome! }));
      // Turma tem o horário dela em Hospedagem e creche; baia e quarto não têm horário.
      const coisas = (r.data ?? [])
        .filter((x) => x.ativo !== false && x.tipo !== 'TURMA' && x.tipo !== 'BAIA')
        .map((x) => ({ id: x.id!, nome: x.nome }));
      setProfissionais(pessoas);
      setRecursos(coisas);
      setCarregou(true);
      setEscolhido((atual) => ({
        profissionais: atual.profissionais || (pessoas[0] ? `f:${pessoas[0].id}` : ''),
        recursos: atual.recursos || (coisas[0] ? `r:${coisas[0].id}` : ''),
      }));
      // Sem ninguém na equipe, abre direto nas salas.
      if (pessoas.length === 0 && coisas.length > 0) setParte('recursos');
    });
  }, [empresaId]);

  const nenhumDono = carregou && profissionais.length === 0 && recursos.length === 0;
  const lista = parte === 'profissionais' ? profissionais : recursos;
  const prefixo = parte === 'profissionais' ? 'f' : 'r';
  const selecionado = escolhido[parte];

  const escolha =
    lista.length > 0 ? (
      <label className="admin__selecao horarios__dono">
        {parte === 'profissionais' ? 'Profissional' : 'Sala ou equipamento'}
        <select value={selecionado} onChange={(e) => setEscolhido({ ...escolhido, [parte]: e.target.value })}>
          {lista.map((o) => (
            <option key={o.id} value={`${prefixo}:${o.id}`}>
              {o.nome}
            </option>
          ))}
        </select>
      </label>
    ) : undefined;

  return (
    <div className="pagina pagina--tela">
      <header>
        <h1>Expediente</h1>
        <p className="horarios__subtitulo">Horários de funcionamento de cada profissional e sala, que definem as vagas da agenda.</p>
      </header>

      {nenhumDono ? (
        <>
          <Alerta
            tipo="info"
            titulo="Cadastre a equipe ou as salas primeiro"
            mensagem="O expediente é de cada profissional (em Equipe) ou de cada sala e equipamento (em Catálogo). Depois de cadastrar, volte aqui para definir os horários."
          />
          <div className="admin__acoes">
            <Link className="botao-link botao-link--primaria" to="/funcionarios/convidar">
              Convidar profissional
            </Link>
            <Link className="botao-link" to="/catalogo/recursos/novo">
              Cadastrar sala ou equipamento
            </Link>
          </div>
        </>
      ) : (
        carregou && (
          <>
            <Abas<Parte>
              id="expediente"
              rotulo="De quem é o horário"
              abas={[
                { chave: 'profissionais', rotulo: `Profissionais (${profissionais.length})` },
                { chave: 'recursos', rotulo: `Salas e equipamentos (${recursos.length})` },
              ]}
              ativa={parte}
              aoMudar={setParte}
            />
            <div className="preenche horarios__painel" id="expediente-painel" role="tabpanel" aria-labelledby={`expediente-aba-${parte}`}>
              {lista.length === 0 ? (
                <Alerta
                  tipo="info"
                  titulo={parte === 'profissionais' ? 'Nenhum profissional na equipe' : 'Nenhuma sala ou equipamento'}
                  mensagem={
                    parte === 'profissionais'
                      ? 'Convide a equipe em Equipe para definir o horário de cada pessoa.'
                      : 'Cadastre salas e equipamentos no Catálogo, na aba Salas e equipamentos. O horário das turmas da creche fica em Hospedagem e creche.'
                  }
                />
              ) : (
                selecionado && (
                  <HorariosDoDono key={selecionado} empresaId={empresaId} dono={selecionado} podeEditar={podeEditar} filtro={escolha} />
                )
              )}
            </div>
          </>
        )
      )}
    </div>
  );
}
