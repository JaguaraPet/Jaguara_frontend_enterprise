import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { api } from '../../api/cliente';
import { Alerta, Botao, Campo, Cartao, Dialogo, Icone } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import { HorariosDoDono } from './HorariosDoDono';
import { TIPOS_RECURSO } from './itensCatalogo';
import type { Recurso, TipoRecurso } from './itensCatalogo';
import '../admin/admin.css';
import './catalogo.css';

/**
 * Sala, equipamento, baia ou veículo numa tela própria (UC-38): dados, horários de
 * disponibilidade (UC-24) e exclusão com confirmação (FA2 e FA3).
 */
export function EditarRecurso() {
  const { recursoId } = useParams();
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const navegar = useNavigate();
  const recemCriado = (useLocation().state as { aviso?: string } | null)?.aviso;
  const novo = !recursoId;
  const [atual, setAtual] = useState<Recurso | null>(null);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoRecurso>('SALA');
  const [ativo, setAtivo] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [naoAchou, setNaoAchou] = useState(false);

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
    });
    return () => {
      vivo = false;
    };
  }, [novo, empresaId, recursoId]);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    setAviso(null);
    const corpo = { nome, tipo, ativo };
    if (novo) {
      const { data, error } = await api.POST('/empresas/{empresaId}/recursos', { params: { path: { empresaId } }, body: corpo });
      setSalvando(false);
      if (error || !data?.id) {
        setAviso({ tipo: 'erro', titulo: 'Não cadastrado', mensagem: mensagemDoErro(error) });
        return;
      }
      // Logo depois de cadastrar, a mesma tela mostra os horários para preencher.
      void navegar(`/catalogo/recursos/${data.id}`, {
        replace: true,
        state: { aviso: 'Cadastro feito. Agora defina os horários de disponibilidade.' },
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
    void navegar('/catalogo?aba=recursos', { state: { aviso: `Exclusão feita: ${atual?.nome ?? 'sala ou equipamento'}` } });
  }

  const voltar = (
    <p>
      <Link className="botao-link botao-link--discreto" to="/catalogo?aba=recursos">
        <Icone nome="arrow-left" tamanho={18} />
        Voltar para salas e equipamentos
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

  return (
    <div className="pagina pagina--formulario">
      {voltar}
      <h1>{novo ? 'Nova sala ou equipamento' : (atual?.nome ?? 'Sala ou equipamento')}</h1>
      {recemCriado && !aviso && <Alerta tipo="sucesso" titulo={recemCriado} />}
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {!novo && !atual ? (
        <p role="status">Carregando…</p>
      ) : (
        <Cartao titulo="Dados" subtitulo="Um agendamento por vez em cada sala ou equipamento, no mesmo horário.">
          <form className="catalogo__formulario" onSubmit={(e) => void salvar(e)} aria-label="Sala ou equipamento">
            <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
            <label className="admin__selecao">
              Tipo
              <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoRecurso)}>
                {TIPOS_RECURSO.map((t) => (
                  <option key={t.valor} value={t.valor}>
                    {t.rotulo}
                  </option>
                ))}
              </select>
            </label>
            <label className="catalogo__descricao catalogo__ativo">
              <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
              Ativo: pode ser escolhido nos agendamentos
            </label>
            <div className="admin__acoes catalogo__descricao">
              <Botao type="submit" carregando={salvando}>
                {novo ? 'Cadastrar e definir horários' : 'Salvar alteração'}
              </Botao>
              <Link className="botao-link botao-link--discreto" to="/catalogo?aba=recursos">
                Cancelar
              </Link>
            </div>
          </form>
        </Cartao>
      )}

      {!novo && atual && (
        <>
          <h2 className="catalogo__secao">Horários de disponibilidade</h2>
          <HorariosDoDono
            empresaId={empresaId}
            dono={`r:${recursoId}`}
            podeEditar={usuario?.permissoes.includes('recurso:editar') ?? false}
            tituloNovo="Novo horário de disponibilidade"
          />
          <Cartao titulo="Excluir" subtitulo="Se já foi usado em agendamentos, sai da lista e continua nos agendamentos antigos.">
            <Botao variante="perigo" onClick={() => setConfirmando(true)}>
              Excluir {atual.nome}
            </Botao>
          </Cartao>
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
