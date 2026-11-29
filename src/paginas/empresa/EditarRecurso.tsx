import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { api } from '../../api/cliente';
import { Abas } from '../../componentes/Abas';
import { Alerta, Botao, Campo, Cartao, Dialogo, Icone } from '../../componentes';
import { marcarMudanca, SEM_RECARREGAR } from '../../layout/EmJanela';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import { HorariosDoDono } from './HorariosDoDono';
import { PetsDaTurma } from './PetsDaTurma';
import { TIPOS_RECURSO } from './itensCatalogo';
import type { Recurso, TipoRecurso } from './itensCatalogo';
import '../admin/admin.css';
import './catalogo.css';

/**
 * Sala, equipamento, baia ou veículo numa janela por cima da lista (UC-38), com as abas Dados
 * (e a exclusão com confirmação, FA2 e FA3) e Horários de disponibilidade (UC-24).
 */
export function EditarRecurso({
  lista = '/catalogo?aba=recursos',
  caminho = '/catalogo/recursos',
  tipoFixo,
}: {
  /** Para onde volta (o Catálogo ou Hospedagem e creche). */
  lista?: string;
  /** Endereço base do recurso, para abrir o recém-criado. */
  caminho?: string;
  /** Em Hospedagem e creche: turma ou baia, sem escolher o tipo. */
  tipoFixo?: TipoRecurso;
} = {}) {
  const { recursoId } = useParams();
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const navegar = useNavigate();
  const estadoDaRota = useLocation().state as { aviso?: string; aba?: 'horarios' | 'pets' } | null;
  const recemCriado = estadoDaRota?.aviso;
  // O passo "Pets nas turmas" de Hospedagem e creche abre a turma já na aba dos pets.
  const abaPedida = estadoDaRota?.aba;
  const novo = !recursoId;
  const [atual, setAtual] = useState<Recurso | null>(null);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoRecurso>(tipoFixo ?? 'SALA');
  const [ativo, setAtivo] = useState(true);
  const [capacidade, setCapacidade] = useState('1');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [naoAchou, setNaoAchou] = useState(false);
  const [aba, setAba] = useState<'dados' | 'horarios' | 'pets'>(
    abaPedida ?? (recemCriado && tipoFixo !== 'BAIA' ? 'horarios' : 'dados'),
  );
  const turma = (atual?.tipo ?? tipo) === 'TURMA';
  // A janela do "novo" continua montada ao virar a do recurso criado: abre nos horários.
  useEffect(() => {
    if (recemCriado && tipoFixo !== 'BAIA') setAba('horarios');
  }, [recemCriado, tipoFixo]);

  useEffect(() => {
    if (novo || !empresaId) return;
    let vivo = true;
    void api.GET('/empresas/{empresaId}/recursos', { params: { path: { empresaId } } }).then(({ data }) => {
      if (!vivo) return;
      const r = (data ?? []).find((x) => x.id === recursoId);
      if (!r) {
        setNaoAchou(true);
        return;
      }
      setAtual(r);
      setNome(r.nome);
      setTipo(r.tipo);
      setAtivo(r.ativo ?? true);
      setCapacidade(String(r.capacidade ?? 1));
    });
    return () => {
      vivo = false;
    };
  }, [novo, empresaId, recursoId]);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    setAviso(null);
    const corpo = { nome, tipo, ativo, capacidade: Math.max(1, Number(capacidade) || 1) };
    if (novo) {
      const { data, error } = await api.POST('/empresas/{empresaId}/recursos', { params: { path: { empresaId } }, body: corpo });
      setSalvando(false);
      if (error || !data?.id) {
        setAviso({ tipo: 'erro', titulo: 'Não cadastrado', mensagem: mensagemDoErro(error) });
        return;
      }
      // Logo depois de cadastrar, a mesma janela mostra os horários para preencher.
      marcarMudanca();
      void navegar(`${caminho}/${data.id}`, {
        replace: true,
        state: {
          aviso:
            tipo === 'BAIA'
              ? 'Cadastro feito.'
              : tipo === 'TURMA'
                ? 'Turma cadastrada. Agora defina o horário de cada dia da semana e depois ponha os pets.'
                : 'Cadastro feito. Agora defina os horários de disponibilidade.',
        },
      });
      return;
    }
    const { data, error } = await api.PATCH('/recursos/{recursoId}', { params: { path: { recursoId: recursoId! } }, body: corpo });
    setSalvando(false);
    if (error || !data) {
      setAviso({ tipo: 'erro', titulo: 'Não salvo', mensagem: mensagemDoErro(error) });
      return;
    }
    setAtual(data);
    marcarMudanca();
    setAviso({ tipo: 'sucesso', titulo: 'Alteração salva' });
  }

  async function excluir() {
    setExcluindo(true);
    const { error } = await api.DELETE('/recursos/{recursoId}', { params: { path: { recursoId: recursoId! } } });
    setExcluindo(false);
    setConfirmando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Não foi possível excluir', mensagem: mensagemDoErro(error) });
      return;
    }
    void navegar(lista, { state: { aviso: `Exclusão feita: ${atual?.nome ?? 'sala ou equipamento'}` } });
  }

  const voltar = (
    <p>
      <Link className="botao-link botao-link--discreto" to={lista}>
        <Icone nome="arrow-left" tamanho={18} />
        {tipoFixo ? 'Voltar para hospedagem e creche' : 'Voltar para salas e equipamentos'}
      </Link>
    </p>
  );

  if (naoAchou) {
    return (
      <div className="pagina pagina--formulario">
        {voltar}
        <Alerta tipo="erro" titulo="Sala ou equipamento não encontrado" mensagem="Pode ter sido excluído." />
      </div>
    );
  }

  const formulario = (
    <Cartao titulo="Dados" subtitulo="Um atendimento por vez em cada sala ou equipamento; nas estadias, até o número de vagas.">
      <form className="catalogo__formulario" onSubmit={(e) => void salvar(e)} aria-label="Sala ou equipamento">
        <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
        {!tipoFixo && (
          <label className="admin__selecao">
            Tipo
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoRecurso)}>
              {/* Turmas, baias e quartos ficam em Hospedagem e creche (um antigo continua aparecendo). */}
              {TIPOS_RECURSO.filter((t) => (t.valor !== 'TURMA' && t.valor !== 'BAIA') || t.valor === atual?.tipo).map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.rotulo}
                </option>
              ))}
            </select>
          </label>
        )}
        <Campo
          rotulo={tipo === 'TURMA' ? 'Vagas por dia' : tipo === 'BAIA' ? 'Quantos pets cabem' : 'Vagas ao mesmo tempo'}
          type="number"
          min={1}
          max={500}
          value={capacidade}
          onChange={(e) => setCapacidade(e.target.value)}
          ajuda={
            tipo === 'TURMA'
              ? 'Quantos pets a turma recebe por dia. O horário dela (por dia da semana) fica na aba Horário da turma, e os pets, em Pets da turma.'
              : 'Para hospedagem e creche: quantos pets cabem juntos (uma baia ou quarto costuma ter 1). Nos atendimentos, vale um por vez.'
          }
        />
        <label className="catalogo__descricao catalogo__ativo">
          <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
          Ativo: pode ser escolhido nos agendamentos
        </label>
        <div className="admin__acoes catalogo__descricao">
          <Botao type="submit" carregando={salvando}>
            {novo ? (tipo === 'TURMA' ? 'Cadastrar e definir o horário da turma' : tipo === 'BAIA' ? 'Cadastrar' : 'Cadastrar e definir horários') : 'Salvar alteração'}
          </Botao>
          <Link className="botao-link botao-link--discreto" to={lista} state={SEM_RECARREGAR}>
            Cancelar
          </Link>
          {!novo && atual && (
            <Botao className="admin__acao-direita" variante="perigo-suave" onClick={() => setConfirmando(true)}>
              Excluir {atual.nome}
            </Botao>
          )}
        </div>
      </form>
    </Cartao>
  );

  return (
    <div className="pagina pagina--formulario">
      {voltar}
      <h1>
        {novo
          ? tipoFixo === 'TURMA'
            ? 'Nova turma da creche'
            : tipoFixo === 'BAIA'
              ? 'Nova baia ou quarto'
              : 'Nova sala ou equipamento'
          : (atual?.nome ?? 'Sala ou equipamento')}
      </h1>
      {recemCriado && !aviso && <Alerta tipo="sucesso" titulo={recemCriado} />}
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {!novo && !atual ? (
        <p role="status">Carregando…</p>
      ) : novo || !atual ? (
        formulario
      ) : (
        <>
          <Abas
            id="recurso"
            rotulo="Partes da sala ou equipamento"
            abas={[
              { chave: 'dados', rotulo: 'Dados' },
              // Baia e quarto não têm horário: recebem o pet o tempo todo, até as vagas.
              ...((atual?.tipo ?? tipo) === 'BAIA' ? [] : [{ chave: 'horarios' as const, rotulo: turma ? 'Horário da turma' : 'Horários de disponibilidade' }]),
              ...(turma ? [{ chave: 'pets' as const, rotulo: 'Pets da turma' }] : []),
            ]}
            ativa={aba}
            aoMudar={setAba}
          />
          <div id="recurso-painel" role="tabpanel" aria-labelledby={`recurso-aba-${aba}`}>
            {aba === 'dados' ? (
              formulario
            ) : aba === 'pets' && turma ? (
              <PetsDaTurma
                empresaId={empresaId}
                recursoId={recursoId!}
                capacidade={atual.capacidade ?? 1}
                podeEditar={usuario?.permissoes.includes('cliente:editar') ?? false}
              />
            ) : (
              <HorariosDoDono
                empresaId={empresaId}
                dono={`r:${recursoId}`}
                podeEditar={usuario?.permissoes.includes('recurso:editar') ?? false}
                tituloNovo={turma ? 'Novo horário da turma' : 'Novo horário de disponibilidade'}
              />
            )}
          </div>
        </>
      )}

      <Dialogo
        aberto={confirmando}
        titulo={`Excluir ${atual?.nome ?? 'o recurso'}?`}
        aoFechar={() => setConfirmando(false)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" carregando={excluindo} onClick={() => void excluir()}>
              Excluir
            </Botao>
          </>
        }
      >
        <p>Os horários de disponibilidade saem junto. Agendamentos futuros impedem a exclusão.</p>
      </Dialogo>
    </div>
  );
}
