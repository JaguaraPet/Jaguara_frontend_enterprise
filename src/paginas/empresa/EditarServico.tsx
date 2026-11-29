import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/cliente';
import { Alerta, Botao, Campo, Cartao, Dialogo, Icone } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { SEM_RECARREGAR } from '../../layout/EmJanela';
import { mensagemDoErro } from '../admin/erros';
import { CATEGORIAS, CATEGORIAS_DIARIA, cobrancaPadrao } from './itensCatalogo';
import type { Categoria, Cobranca, Servico, ServicoEntrada } from './itensCatalogo';
import '../admin/admin.css';
import './catalogo.css';

const VAZIO = {
  nome: '',
  descricao: '',
  categoria: 'CONSULTA' as Categoria,
  preco: '',
  duracao: '30',
  cobranca: 'POR_ATENDIMENTO' as Cobranca,
  ativo: true,
  recursosExigidos: [] as string[],
  /** Diária: entrada a partir de e saída até (check-in e check-out); vazias, o tutor escolhe a hora. */
  entrada: '',
  saida: '',
  /** Diária com entrada e saída fixas (hotel, creche) ou com a chegada escolhida pelo tutor. */
  horarioFixo: false,
};

/**
 * Cadastrar, alterar e excluir um serviço do catálogo (UC-38) numa tela própria. Mudar o preço
 * não muda os agendamentos já marcados (RN27); excluir pede confirmação (FA2 e FA3).
 */
export function EditarServico({
  lista = '/catalogo',
  diaria = false,
}: {
  /** Para onde volta (o Catálogo ou Hospedagem e creche). */
  lista?: string;
  /** Aberto em Hospedagem e creche: o novo já nasce como diária de hospedagem. */
  diaria?: boolean;
} = {}) {
  const { servicoId } = useParams();
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const navegar = useNavigate();
  const novo = !servicoId;
  // Preço é dinheiro: só com a permissão de configurar recebimentos, preços e planos.
  const podePreco = usuario?.permissoes.includes('financeiro:configurar') ?? false;
  const [atual, setAtual] = useState<Servico | null>(null);
  const [form, setForm] = useState(
    diaria ? { ...VAZIO, categoria: 'HOSPEDAGEM' as Categoria, cobranca: 'POR_DIARIA' as Cobranca, duracao: '1440', horarioFixo: true } : VAZIO,
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [naoAchou, setNaoAchou] = useState(false);
  const [recursos, setRecursos] = useState<{ id: string; nome: string }[]>([]);

  // Salas e equipamentos que o serviço pode ocupar ao mesmo tempo (ex.: centro cirúrgico e anestesia).
  useEffect(() => {
    if (!empresaId) return;
    void api.GET('/empresas/{empresaId}/recursos', { params: { path: { empresaId } } }).then(({ data }) => {
      setRecursos((data ?? []).filter((r) => r.ativo).map((r) => ({ id: r.id!, nome: r.nome })));
    });
  }, [empresaId]);

  useEffect(() => {
    if (novo || !empresaId) return;
    let ativo = true;
    void api.GET('/empresas/{empresaId}/servicos', { params: { path: { empresaId } } }).then(({ data }) => {
      if (!ativo) return;
      const s = (data ?? []).find((x) => x.id === servicoId);
      if (!s) {
        setNaoAchou(true);
        return;
      }
      setAtual(s);
      setForm({
        nome: s.nome,
        descricao: s.descricao,
        categoria: s.categoria,
        preco: String(s.preco).replace('.', ','),
        duracao: String(s.duracaoMinutos),
        cobranca: s.cobranca ?? cobrancaPadrao(s.categoria),
        ativo: s.ativo ?? true,
        recursosExigidos: s.recursosExigidos ?? [],
        entrada: s.horaEntrada ?? '',
        saida: s.horaSaida ?? '',
        horarioFixo: !!s.horaEntrada,
      });
    });
    return () => {
      ativo = false;
    };
  }, [novo, empresaId, servicoId]);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    const preco = Number(form.preco.replace(',', '.'));
    const corpo: ServicoEntrada = {
      nome: form.nome,
      descricao: form.descricao,
      categoria: form.categoria,
      preco,
      duracaoMinutos: Number(form.duracao),
      cobranca: form.cobranca,
      ativo: form.ativo,
      recursosExigidos: form.cobranca === 'POR_DIARIA' ? [] : form.recursosExigidos,
      // Entrada e saída só na diária (vazias: o tutor escolhe a hora de chegada).
      ...(form.cobranca === 'POR_DIARIA'
        ? { horaEntrada: form.horarioFixo ? form.entrada || null : null, horaSaida: form.horarioFixo ? form.saida || null : null }
        : {}),
    };
    setSalvando(true);
    setErro(null);
    const { error } = novo
      ? await api.POST('/empresas/{empresaId}/servicos', { params: { path: { empresaId } }, body: corpo })
      : await api.PATCH('/servicos/{servicoId}', { params: { path: { servicoId: servicoId! } }, body: corpo });
    setSalvando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    const aviso = novo
      ? `Serviço ${form.nome.trim()} cadastrado`
      : atual && atual.preco !== preco
        ? 'Serviço alterado. O preço novo vale para os próximos agendamentos; os já marcados mantêm o preço contratado.'
        : 'Serviço alterado';
    void navegar(lista, { state: { aviso } });
  }

  async function excluir() {
    setExcluindo(true);
    const { error } = await api.DELETE('/servicos/{servicoId}', { params: { path: { servicoId: servicoId! } } });
    setExcluindo(false);
    setConfirmando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    void navegar(lista, { state: { aviso: `Serviço ${atual?.nome ?? ''} excluído` } });
  }

  const voltar = (
    <p>
      <Link className="botao-link botao-link--discreto" to={lista}>
        <Icone nome="arrow-left" tamanho={18} />
        {diaria ? 'Voltar para hospedagem e creche' : 'Voltar para os serviços'}
      </Link>
    </p>
  );

  if (naoAchou) {
    return (
      <div className="pagina pagina--formulario">
        {voltar}
        <Alerta tipo="erro" titulo="Serviço não encontrado" mensagem="Ele pode ter sido excluído." />
      </div>
    );
  }

  return (
    <div className="pagina pagina--formulario">
      {voltar}
      <h1>{novo ? (diaria ? 'Nova diária' : 'Novo serviço') : diaria ? 'Alterar diária' : 'Alterar serviço'}</h1>
      {erro && <Alerta tipo="erro" titulo={novo ? 'Serviço não cadastrado' : 'Não foi possível concluir'} mensagem={erro} />}
      {!novo && !atual ? (
        <p role="status">Carregando…</p>
      ) : (
        <Cartao titulo="Dados do serviço" subtitulo="É o que o tutor vê no app ao pedir um agendamento.">
          <form className="catalogo__formulario" onSubmit={(e) => void salvar(e)} aria-label="Serviço">
            <Campo rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
            <label className="admin__selecao">
              Categoria
              <select
                value={form.categoria}
                onChange={(e) => {
                  const categoria = e.target.value as Categoria;
                  // Ao trocar para hospedagem ou creche, sugere a cobrança por diária (a diária já é).
                  setForm({ ...form, categoria, cobranca: novo && !diaria ? cobrancaPadrao(categoria) : form.cobranca });
                }}
              >
                {(diaria ? CATEGORIAS.filter((c) => CATEGORIAS_DIARIA.includes(c.valor) || c.valor === form.categoria) : CATEGORIAS).map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.rotulo}
                  </option>
                ))}
              </select>
            </label>
            {/* Em Hospedagem e creche, tudo é por diária: a escolha só aparece no Catálogo. */}
            {!diaria && (
              <label className="admin__selecao">
                Como cobra
                <select value={form.cobranca} onChange={(e) => setForm({ ...form, cobranca: e.target.value as Cobranca })}>
                  <option value="POR_ATENDIMENTO">Por atendimento (consulta, banho, visita)</option>
                  <option value="POR_DIARIA">Por diária (hospedagem, creche, cuidado diurno)</option>
                </select>
              </label>
            )}
            <Campo
              rotulo={form.cobranca === 'POR_DIARIA' ? 'Preço da diária (R$)' : 'Preço (R$)'}
              inputMode="decimal"
              value={form.preco}
              onChange={(e) => setForm({ ...form, preco: e.target.value })}
              disabled={!podePreco}
              ajuda={podePreco ? undefined : 'Só quem o Proprietário deixou configurar preços muda o preço.'}
              required
            />
            {(form.cobranca !== 'POR_DIARIA' || !form.horarioFixo) && (
              <Campo
                rotulo={form.cobranca === 'POR_DIARIA' ? 'Quanto dura cada diária (minutos)' : 'Duração (minutos)'}
                ajuda={
                  form.cobranca === 'POR_DIARIA'
                    ? form.categoria === 'HOSPEDAGEM'
                      ? 'Na hospedagem, cada diária é uma noite, contada da chegada.'
                      : 'Ex.: 300 = 5 horas (meia diária), 600 = 10 horas.'
                    : undefined
                }
                type="number"
                min={5}
                step={5}
                value={form.duracao}
                onChange={(e) => setForm({ ...form, duracao: e.target.value })}
                required
              />
            )}
            {form.cobranca === 'POR_DIARIA' && (
              <fieldset className="catalogo__janela catalogo__descricao">
                <legend>Horário da diária</legend>
                <div className="catalogo__modo-diaria" role="radiogroup" aria-label="Horário da diária">
                  <label className="catalogo__ativo">
                    <input type="radio" name="horario-diaria" checked={form.horarioFixo} onChange={() => setForm({ ...form, horarioFixo: true })} />
                    <span>
                      <strong>Entrada e saída fixas</strong> (hotel, creche): o tutor escolhe só o dia
                    </span>
                  </label>
                  <label className="catalogo__ativo">
                    <input type="radio" name="horario-diaria" checked={!form.horarioFixo} onChange={() => setForm({ ...form, horarioFixo: false })} />
                    <span>
                      <strong>O tutor escolhe a hora de chegada</strong> (meia diária, cuidado por horas)
                    </span>
                  </label>
                </div>
                {form.horarioFixo && (
                  <>
                    <div className="catalogo__janela-campos">
                      <Campo rotulo="Entrada a partir de" type="time" value={form.entrada} onChange={(e) => setForm({ ...form, entrada: e.target.value })} />
                      <Campo rotulo="Saída até" type="time" value={form.saida} onChange={(e) => setForm({ ...form, saida: e.target.value })} />
                    </div>
                    <p className="campo__ajuda">
                      {form.entrada && form.saida
                        ? form.saida <= form.entrada
                          ? `Hotel: entra a partir das ${form.entrada} e sai até as ${form.saida} do dia seguinte (cada diária é uma noite).`
                          : `Entra a partir das ${form.entrada} e sai até as ${form.saida} do mesmo dia.`
                        : 'Saída antes da entrada é no dia seguinte (hotel: 14:00 e 12:00); depois, no mesmo dia (creche: 07:00 e 19:00).'}
                      {form.categoria === 'CRECHE' ? ' Na creche, o pet que está numa turma segue o horário da turma.' : ''}
                    </p>
                    {(!form.entrada || !form.saida) && <p className="campo__erro">Informe a entrada e a saída.</p>}
                  </>
                )}
              </fieldset>
            )}
            {form.cobranca !== 'POR_DIARIA' && recursos.length > 0 && (
              <fieldset className="catalogo__descricao catalogo__exigidos">
                <legend>Também ocupa ao mesmo tempo (opcional)</legend>
                <p className="catalogo__ajuda">
                  Para serviços que precisam de mais de uma sala ou equipamento juntos. A agenda só oferece horário com todos livres.
                </p>
                {recursos.map((r) => (
                  <label key={r.id} className="catalogo__ativo">
                    <input
                      type="checkbox"
                      checked={form.recursosExigidos.includes(r.id)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          recursosExigidos: e.target.checked
                            ? [...form.recursosExigidos, r.id].slice(0, 5)
                            : form.recursosExigidos.filter((x) => x !== r.id),
                        })
                      }
                    />
                    {r.nome}
                  </label>
                ))}
              </fieldset>
            )}
            <label className="admin__selecao catalogo__descricao">
              Descrição
              <textarea rows={3} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} required />
            </label>
            <label className="catalogo__descricao catalogo__ativo">
              <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
              Ativo no catálogo: os tutores veem e podem pedir
            </label>
            <div className="admin__acoes catalogo__descricao">
              <Botao type="submit" carregando={salvando} disabled={form.cobranca === 'POR_DIARIA' && form.horarioFixo && (!form.entrada || !form.saida)}>
                {novo ? 'Cadastrar serviço' : 'Salvar alteração'}
              </Botao>
              <Link className="botao-link botao-link--discreto" to={lista} state={SEM_RECARREGAR}>
                Cancelar
              </Link>
              {!novo && atual && (
                <Botao className="admin__acao-direita" variante="perigo-suave" onClick={() => setConfirmando(true)}>
                  Excluir serviço
                </Botao>
              )}
            </div>
          </form>
        </Cartao>
      )}

      <Dialogo
        aberto={confirmando}
        titulo={`Excluir ${atual?.nome ?? 'o serviço'}?`}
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
        <p>O serviço sai do catálogo e os tutores não conseguem mais pedi-lo. Se ele já foi usado, continua nos agendamentos e atendimentos antigos. Agendamentos futuros impedem a exclusão.</p>
      </Dialogo>
    </div>
  );
}
