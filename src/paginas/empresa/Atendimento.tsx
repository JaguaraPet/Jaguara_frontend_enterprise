import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/admin.css';
import './indicadores.css';
import './atendimento.css';
import { Icone } from '../../componentes/Icone';
import { IndicadorEtapas, NavegacaoEtapas } from '../../componentes/Etapas';

type Atendimento = components['schemas']['Atendimento'];
type Servico = components['schemas']['Servico'];
type Produto = components['schemas']['Produto'];
type Detalhe = components['schemas']['AgendamentoDetalhe'];

/** Data de hoje em Brasília (AAAA-MM-DD), para a aplicação da vacina e o início da receita. */
const hojeBrasilia = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
const somarDias = (data: string, dias: number) =>
  new Date(new Date(`${data}T12:00:00Z`).getTime() + dias * 86_400_000).toISOString().slice(0, 10);

interface DadosVacina {
  nome: string;
  fabricante: string;
  lote: string;
  proximaDose: string;
}
interface DadosExame {
  tipo: string;
  laboratorio: string;
  resultado: string;
}
interface DadosReceita {
  medicamento: string;
  dosagem: string;
  via: string;
  intervaloHoras: number;
  dias: number;
}

const RECEITA_VAZIA: DadosReceita = { medicamento: '', dosagem: '', via: 'Oral', intervaloHoras: 12, dias: 7 };

const ATALHOS_DOSE = [
  { rotulo: 'Em 21 dias', dias: 21 },
  { rotulo: 'Em 30 dias', dias: 30 },
  { rotulo: 'Em 1 ano', dias: 365 },
];

/** O que a agenda passa ao abrir a tela (serviço e pet do horário). */
export interface ContextoAgendamento {
  servicoId?: string;
  servicoNome?: string;
  petNome?: string;
  dataHoraInicio?: string;
}

/** Um serviço ou um produto vendido no atendimento (a conta junta os dois). */
interface Item {
  servicoId?: string;
  produtoId?: string;
  quantidade: number;
  observacao: string;
}

const chaveDoItem = (i: { servicoId?: string; produtoId?: string }) => i.servicoId ?? `p:${i.produtoId}`;

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

type Passo = 'feito' | 'saude' | 'cobranca';
const TITULO_PASSO: Record<Passo, string> = {
  feito: 'O que foi feito',
  saude: 'Carteira de saúde',
  cobranca: 'Cobrança',
};

/** AAAA-MM-DD no fuso do navegador. */
function diaLocal(d: Date): string {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

/** Valor de um campo datetime-local (AAAA-MM-DDTHH:MM, no fuso do navegador). */
function paraCampo(d: Date): string {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${diaLocal(d)}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** Registrar serviços e atendimento (UC-23, RN27, RN28). */
export function RegistrarAtendimento() {
  const { agendamentoId = '' } = useParams();
  const contexto = (useLocation().state ?? {}) as ContextoAgendamento;
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeEditar = usuario?.permissoes.includes('atendimento:editar') ?? false;
  const [atendimento, setAtendimento] = useState<Atendimento | null | undefined>(undefined);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [produtoExtra, setProdutoExtra] = useState('');
  const [procedimentos, setProcedimentos] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [peso, setPeso] = useState('');
  const [itens, setItens] = useState<Item[]>(() =>
    contexto.servicoId ? [{ servicoId: contexto.servicoId, quantidade: 1, observacao: '' }] : [],
  );
  const [extra, setExtra] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  const [vacina, setVacina] = useState<DadosVacina>({ nome: '', fabricante: '', lote: '', proximaDose: '' });
  const [exame, setExame] = useState<DadosExame>({ tipo: '', laboratorio: '', resultado: '' });
  const [receitas, setReceitas] = useState<DadosReceita[]>([{ ...RECEITA_VAZIA }]);
  const mudarReceita = (i: number, mudanca: Partial<DadosReceita>) =>
    setReceitas((atuais) => atuais.map((r, j) => (j === i ? { ...r, ...mudanca } : r)));

  useEffect(() => {
    let ativo = true;
    void api.GET('/agendamentos/{agendamentoId}', { params: { path: { agendamentoId } } }).then(({ data }) => {
      if (!ativo || !data) return;
      setDetalhe(data);
      setItens((atuais) => (atuais.length ? atuais : [{ servicoId: data.servicoId, quantidade: 1, observacao: '' }]));
      if (data.categoria === 'VACINACAO') setVacina((v) => ({ ...v, nome: v.nome || data.servicoNome }));
      if (data.categoria === 'EXAME') setExame((e) => ({ ...e, tipo: e.tipo || data.servicoNome }));
    });
    return () => {
      ativo = false;
    };
  }, [agendamentoId]);

  /**
   * Leva à carteira do pet o que foi feito no atendimento: a vacina (com o selo da clínica e o
   * lembrete da próxima dose), o resultado do exame e a receita (com os lembretes das doses).
   */
  // O registro abre no dia agendado, a qualquer hora (o pet pode chegar antes), e depois dele.
  const [agora] = useState(() => Date.now());
  const inicioDoHorario = detalhe?.dataHoraInicio ?? contexto.dataHoraInicio;
  const antesDoHorario = !!inicioDoHorario && diaLocal(new Date(inicioDoHorario)) > diaLocal(new Date(agora));
  const diaDoHorario = inicioDoHorario
    ? new Date(inicioDoHorario).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })
    : '';
  // Quando o pet foi atendido: o horário agendado, se já passou; senão, agora. Dá para corrigir.
  const [atendidoEm, setAtendidoEm] = useState('');
  const atendidoPadrao = paraCampo(
    inicioDoHorario && new Date(inicioDoHorario).getTime() <= agora ? new Date(inicioDoHorario) : new Date(agora),
  );

  // O registro vai em etapas curtas; a da carteira de saúde só aparece quando o pet está liberado.
  const [etapa, setEtapa] = useState(0);
  const passos: Passo[] = detalhe?.podeRegistrarSaude ? ['feito', 'saude', 'cobranca'] : ['feito', 'cobranca'];
  const passo = passos[Math.min(etapa, passos.length - 1)];

  function continuar() {
    if (passo === 'feito' && !procedimentos.trim()) {
      setAviso({ tipo: 'erro', titulo: 'Descreva os procedimentos realizados' });
      return;
    }
    setAviso(null);
    setEtapa(etapa + 1);
  }

  async function registrarSaude(): Promise<string[]> {
    if (!detalhe?.podeRegistrarSaude) return [];
    const petId = detalhe.petId;
    const quem = `${detalhe.profissionalNome ?? 'Equipe'} · ${detalhe.empresaNome}`;
    const hoje = hojeBrasilia();
    const feitos: string[] = [];
    if (detalhe.categoria === 'VACINACAO' && vacina.nome.trim()) {
      const { error } = await api.POST('/pets/{petId}/vacinacoes', {
        params: { path: { petId } },
        body: {
          nomeVacina: vacina.nome.trim(),
          fabricante: vacina.fabricante.trim() || undefined,
          lote: vacina.lote.trim() || undefined,
          dataAplicacao: hoje,
          dataProximaDose: vacina.proximaDose || undefined,
          responsavelAplicacao: quem,
        },
      });
      if (!error) feitos.push(vacina.proximaDose ? 'vacina e lembrete da próxima dose' : 'vacina');
    }
    if (detalhe.categoria === 'EXAME' && exame.tipo.trim()) {
      const { error } = await api.POST('/pets/{petId}/exames', {
        params: { path: { petId } },
        body: {
          tipoExame: exame.tipo.trim(),
          dataRealizacao: hoje,
          laboratorio: exame.laboratorio.trim() || detalhe.empresaNome,
          resultado: exame.resultado.trim() || undefined,
        },
      });
      if (!error) feitos.push('exame');
    }
    // Cada medicamento da receita vira um tratamento, com os próprios lembretes.
    let tratamentos = 0;
    for (const receita of receitas.filter((r) => r.medicamento.trim() && r.dosagem.trim())) {
      const { error } = await api.POST('/pets/{petId}/tratamentos', {
        params: { path: { petId } },
        body: {
          medicamento: receita.medicamento.trim(),
          dosagem: receita.dosagem.trim(),
          viaAdministracao: receita.via.trim() || 'Oral',
          intervaloHoras: receita.intervaloHoras,
          dataInicio: hoje,
          dataFim: somarDias(hoje, Math.max(1, receita.dias) - 1),
          // A primeira dose fica para a próxima hora cheia, a partir da saída da clínica.
          horaPrimeiraDose: `${String((new Date(Date.now() - 3 * 3_600_000).getUTCHours() + 1) % 24).padStart(2, '0')}:00`,
          observacoes: `Receitado por ${quem}.`,
        },
      });
      if (!error) tratamentos++;
    }
    if (tratamentos === 1) feitos.push('receita com os lembretes das doses');
    if (tratamentos > 1) feitos.push(`receita com ${tratamentos} medicamentos e os lembretes das doses`);
    return feitos;
  }

  useEffect(() => {
    let ativo = true;
    void api
      .GET('/agendamentos/{agendamentoId}/atendimento', { params: { path: { agendamentoId } } })
      .then(({ data }) => {
        if (ativo) setAtendimento(data ?? null);
      });
    return () => {
      ativo = false;
    };
  }, [agendamentoId]);

  useEffect(() => {
    if (!empresaId) return;
    void api.GET('/empresas/{empresaId}/servicos', { params: { path: { empresaId } } }).then(({ data }) => {
      setServicos((data ?? []).filter((s) => s.ativo !== false));
    });
    void api
      .GET('/empresas/{empresaId}/produtos', { params: { path: { empresaId } } })
      .then(({ data }) => setProdutos((data ?? []).filter((p) => p.ativo)))
      .catch(() => undefined);
  }, [empresaId]);

  const nomeServico = (id?: string) => servicos.find((s) => s.id === id)?.nome ?? (id === contexto.servicoId ? contexto.servicoNome : undefined) ?? 'Serviço';
  const nomeDoItem = (i: { servicoId?: string; produtoId?: string }) =>
    i.produtoId ? (produtos.find((p) => p.id === i.produtoId)?.nome ?? 'Produto') : nomeServico(i.servicoId);

  function adicionarProduto() {
    if (!produtoExtra || itens.some((i) => i.produtoId === produtoExtra)) return;
    setItens([...itens, { produtoId: produtoExtra, quantidade: 1, observacao: '' }]);
    setProdutoExtra('');
  }

  function adicionarExtra() {
    if (!extra || itens.some((i) => i.servicoId === extra)) return;
    setItens([...itens, { servicoId: extra, quantidade: 1, observacao: '' }]);
    setExtra('');
  }

  function alterarItem(indice: number, mudanca: Partial<Item>) {
    setItens(itens.map((i, n) => (n === indice ? { ...i, ...mudanca } : i)));
  }

  async function registrar(evento: FormEvent) {
    evento.preventDefault();
    if (itens.length === 0) {
      setAviso({ tipo: 'erro', titulo: 'Inclua ao menos um serviço' });
      return;
    }
    const pesoKg = peso.trim() ? Number(peso.trim().replace(',', '.')) : undefined;
    if (pesoKg !== undefined && !(pesoKg > 0 && pesoKg <= 200 && /^\d{1,3}([.,]\d{1,2})?$/.test(peso.trim()))) {
      setAviso({ tipo: 'erro', titulo: 'Confira o peso', mensagem: 'Informe o peso em kg, até 200, com no máximo duas casas (ex.: 29,5).' });
      return;
    }
    setSalvando(true);
    const { data, error } = await api.POST('/agendamentos/{agendamentoId}/atendimento', {
      params: { path: { agendamentoId } },
      body: {
        procedimentosRealizados: procedimentos,
        observacoesClinicas: observacoes || undefined,
        atendidoEm: new Date(atendidoEm || atendidoPadrao).toISOString(),
        ...(pesoKg !== undefined ? { pesoKg } : {}),
        itens: itens.map((i) => ({
          ...(i.produtoId ? { produtoId: i.produtoId } : { servicoId: i.servicoId }),
          quantidade: i.quantidade,
          observacao: i.observacao || undefined,
        })),
      },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Atendimento não registrado', mensagem: mensagemDoErro(error) });
      return;
    }
    setAtendimento(data);
    const feitos = await registrarSaude();
    setAviso({
      tipo: 'sucesso',
      titulo: 'Atendimento registrado',
      mensagem: feitos.length
        ? `Já está na carteira do pet: ${feitos.join(', ')}. O tutor vê no app.`
        : 'O agendamento ficou como realizado.',
    });
  }

  function abrirEdicao() {
    setProcedimentos(atendimento?.procedimentosRealizados ?? '');
    setObservacoes(atendimento?.observacoesClinicas ?? '');
    setJustificativa('');
    setEditando(true);
  }

  async function salvarEdicao(evento: FormEvent) {
    evento.preventDefault();
    if (!atendimento?.id) return;
    setSalvando(true);
    const { data, error } = await api.PATCH('/atendimentos/{atendimentoId}', {
      params: { path: { atendimentoId: atendimento.id } },
      body: { procedimentosRealizados: procedimentos, observacoesClinicas: observacoes, justificativa },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Alteração não salva', mensagem: mensagemDoErro(error) });
      return;
    }
    setAtendimento(data);
    setEditando(false);
    setAviso({ tipo: 'sucesso', titulo: 'Atendimento alterado', mensagem: 'A alteração foi registrada na auditoria.' });
  }

  const subtitulo = [
    detalhe?.petNome ?? contexto.petNome,
    detalhe?.servicoNome ?? contexto.servicoNome,
    detalhe?.tutorNome,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="pagina pagina--formulario">
      <p>
        <Link className="botao-link botao-link--discreto" to="/agenda"><Icone nome="arrow-left" tamanho={18} />Voltar para a agenda</Link>
      </p>
      <h1>Atendimento</h1>
      {subtitulo && <p className="atendimento__contexto">{subtitulo}</p>}
      {detalhe && detalhe.alergias.length > 0 && (
        <Alerta tipo="alerta" titulo={detalhe.alergias.join('; ')} />
      )}
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      {atendimento === undefined && <p role="status">Carregando…</p>}

      {atendimento === null && antesDoHorario && (
        <Alerta
          tipo="info"
          titulo={`O atendimento é no dia ${diaDoHorario}`}
          mensagem="O registro abre no dia agendado."
        />
      )}

      {atendimento === null && !antesDoHorario &&
        (podeEditar ? (
          <form className="atendimento__formulario" onSubmit={registrar} aria-label="Registrar atendimento">
            <IndicadorEtapas etapas={passos.map((p) => TITULO_PASSO[p])} atual={etapa} rotulo="Etapas do registro" />

            {passo === 'feito' && (
              <div className="etapas__conteudo">
                <label className="admin__selecao">
                  Quando foi atendido
                  <input
                    type="datetime-local"
                    value={atendidoEm || atendidoPadrao}
                    max={paraCampo(new Date(agora))}
                    onChange={(e) => setAtendidoEm(e.target.value)}
                    required
                  />
                </label>
                <label className="admin__selecao">
                  Procedimentos realizados
                  <textarea value={procedimentos} onChange={(e) => setProcedimentos(e.target.value)} rows={4} required />
                </label>
                <label className="admin__selecao">
                  Observações clínicas (opcional)
                  <textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={3} />
                </label>
                {/* O peso vai para a curva do tutor, marcado como pesado na clínica (com a edição clínica). */}
                {detalhe?.podeRegistrarSaude && (
                  <Campo
                    rotulo="Peso do pet hoje (kg, opcional)"
                    inputMode="decimal"
                    value={peso}
                    onChange={(e) => setPeso(e.target.value)}
                    ajuda="Vai para a curva de peso no app do tutor, marcado como pesado na clínica."
                  />
                )}

                {detalhe && !detalhe.podeRegistrarSaude && (
                  <Alerta
                    tipo="info"
                    titulo="A carteira de saúde deste pet não está liberada para a empresa"
                    mensagem="O atendimento fica registrado. Para a vacina, o exame ou a receita irem direto para o app do tutor, peça a ele para compartilhar o pet com a clínica com edição clínica."
                  />
                )}
              </div>
            )}

            {passo === 'saude' && (
              <div className="etapas__conteudo">

                {detalhe?.podeRegistrarSaude && detalhe.categoria === 'VACINACAO' && (
                  <fieldset className="atendimento__saude">
                    <legend>Vacina aplicada · vai para a carteira com o selo da empresa</legend>
                    <div className="atendimento__grade">
                      <Campo rotulo="Vacina" value={vacina.nome} onChange={(e) => setVacina({ ...vacina, nome: e.target.value })} />
                      <Campo rotulo="Fabricante" value={vacina.fabricante} onChange={(e) => setVacina({ ...vacina, fabricante: e.target.value })} />
                      <Campo rotulo="Lote" value={vacina.lote} onChange={(e) => setVacina({ ...vacina, lote: e.target.value })} />
                      <Campo
                        rotulo="Próxima dose"
                        type="date"
                        min={hojeBrasilia()}
                        value={vacina.proximaDose}
                        onChange={(e) => setVacina({ ...vacina, proximaDose: e.target.value })}
                      />
                    </div>
                    <div className="atendimento__atalhos" aria-label="Atalhos para a próxima dose">
                      {ATALHOS_DOSE.map((a) => (
                        <button
                          key={a.dias}
                          type="button"
                          onClick={() => setVacina({ ...vacina, proximaDose: somarDias(hojeBrasilia(), a.dias) })}
                        >
                          {a.rotulo}
                        </button>
                      ))}
                    </div>
                    <p className="atendimento__nota">O tutor recebe o lembrete da próxima dose um dia antes.</p>
                  </fieldset>
                )}

                {detalhe?.podeRegistrarSaude && detalhe.categoria === 'EXAME' && (
                  <fieldset className="atendimento__saude">
                    <legend>Resultado do exame · vai para a carteira do pet</legend>
                    <div className="atendimento__grade">
                      <Campo rotulo="Exame" value={exame.tipo} onChange={(e) => setExame({ ...exame, tipo: e.target.value })} />
                      <Campo
                        rotulo="Laboratório"
                        value={exame.laboratorio}
                        placeholder={detalhe.empresaNome}
                        onChange={(e) => setExame({ ...exame, laboratorio: e.target.value })}
                      />
                    </div>
                    <label className="admin__selecao">
                      Resultado (opcional, pode ser preenchido depois)
                      <textarea value={exame.resultado} onChange={(e) => setExame({ ...exame, resultado: e.target.value })} rows={3} />
                    </label>
                  </fieldset>
                )}

                {detalhe?.podeRegistrarSaude && detalhe.categoria !== 'VACINACAO' && (
                  <fieldset className="atendimento__saude">
                    <legend>Receita (opcional) · cada medicamento vira um tratamento com lembretes no app do tutor</legend>
                    {receitas.map((receita, i) => (
                      <div key={i} className="atendimento__receita" role="group" aria-label={`Medicamento ${i + 1}`}>
                        {receitas.length > 1 && (
                          <div className="atendimento__receita-topo">
                            <strong>Medicamento {i + 1}</strong>
                            <Botao variante="perigo-suave" onClick={() => setReceitas((atuais) => atuais.filter((_, j) => j !== i))}>
                              Remover
                            </Botao>
                          </div>
                        )}
                        <div className="atendimento__grade">
                          <Campo rotulo="Medicamento" value={receita.medicamento} onChange={(e) => mudarReceita(i, { medicamento: e.target.value })} />
                          <Campo
                            rotulo="Dose"
                            placeholder="Ex.: 1 comprimido"
                            value={receita.dosagem}
                            onChange={(e) => mudarReceita(i, { dosagem: e.target.value })}
                          />
                          <Campo rotulo="Via" value={receita.via} onChange={(e) => mudarReceita(i, { via: e.target.value })} />
                          <Campo
                            rotulo="A cada (horas)"
                            type="number"
                            min={1}
                            max={72}
                            value={receita.intervaloHoras}
                            onChange={(e) => mudarReceita(i, { intervaloHoras: Math.max(1, Number(e.target.value)) })}
                          />
                          <Campo
                            rotulo="Por quantos dias"
                            type="number"
                            min={1}
                            max={90}
                            value={receita.dias}
                            onChange={(e) => mudarReceita(i, { dias: Math.max(1, Number(e.target.value)) })}
                          />
                        </div>
                      </div>
                    ))}
                    {receitas.length < 10 && (
                      <Botao variante="secundaria" onClick={() => setReceitas((atuais) => [...atuais, { ...RECEITA_VAZIA }])}>
                        + Adicionar outro medicamento
                      </Botao>
                    )}
                  </fieldset>
                )}

              </div>
            )}

            {passo === 'cobranca' && (
              <div className="etapas__conteudo">
                <fieldset className="atendimento__itens">
                  <legend>Serviços e produtos cobrados</legend>
                  {itens.length === 0 && <p>Nenhum serviço incluído.</p>}
                  {itens.map((item, n) => (
                    <div key={chaveDoItem(item)} className="atendimento__item">
                      <strong>
                        {item.produtoId && <Icone nome="package-variant-closed" tamanho={16} />} {nomeDoItem(item)}
                      </strong>
                      <Campo
                        rotulo="Quantidade"
                        type="number"
                        min={1}
                        value={item.quantidade}
                        onChange={(e) => alterarItem(n, { quantidade: Math.max(1, Number(e.target.value)) })}
                      />
                      <Campo
                        rotulo="Observação"
                        value={item.observacao}
                        onChange={(e) => alterarItem(n, { observacao: e.target.value })}
                      />
                      {(item.produtoId || item.servicoId !== (detalhe?.servicoId ?? contexto.servicoId)) && (
                        <Botao variante="texto" onClick={() => setItens(itens.filter((_, i) => i !== n))}>
                          Tirar
                        </Botao>
                      )}
                    </div>
                  ))}
                  <div className="atendimento__extra">
                    <label className="admin__selecao">
                      Serviço extra
                      <select value={extra} onChange={(e) => setExtra(e.target.value)}>
                        <option value="">Escolha</option>
                        {servicos
                          .filter((s) => !itens.some((i) => i.servicoId === s.id))
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nome} · {reais(s.preco)}
                            </option>
                          ))}
                      </select>
                    </label>
                    <Botao variante="secundaria" onClick={adicionarExtra} disabled={!extra}>
                      Incluir
                    </Botao>
                  </div>
                  {produtos.length > 0 && (
                    <div className="atendimento__extra">
                      <label className="admin__selecao">
                        Produto vendido
                        <select value={produtoExtra} onChange={(e) => setProdutoExtra(e.target.value)}>
                          <option value="">Escolha</option>
                          {produtos
                            .filter((p) => !itens.some((i) => i.produtoId === p.id))
                            .map((p) => (
                              <option key={p.id} value={p.id} disabled={!p.disponivel}>
                                {p.nome} · {reais(p.preco)}
                                {p.disponivel ? '' : ' · esgotado'}
                              </option>
                            ))}
                        </select>
                      </label>
                      <Botao variante="secundaria" onClick={adicionarProduto} disabled={!produtoExtra}>
                        Incluir produto
                      </Botao>
                    </div>
                  )}
                </fieldset>
              </div>
            )}

            <NavegacaoEtapas
              atual={etapa}
              total={passos.length}
              aoVoltar={() => setEtapa(etapa - 1)}
              aoContinuar={continuar}
              final={
                <Botao type="submit" carregando={salvando}>
                  Registrar atendimento
                </Botao>
              }
            />
          </form>
        ) : (
          <Alerta tipo="info" titulo="Atendimento ainda não registrado" />
        ))}

      {atendimento && !editando && (
        <Cartao
          titulo="Atendimento finalizado"
          subtitulo={atendimento.finalizadoEm ? new Date(atendimento.finalizadoEm).toLocaleString('pt-BR') : undefined}
        >
          <dl className="admin__detalhes">
            <dt>Procedimentos</dt>
            <dd>{atendimento.procedimentosRealizados}</dd>
            <dt>Observações</dt>
            <dd>{atendimento.observacoesClinicas || '-'}</dd>
          </dl>
          <table className="relatorios__tabela">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Quantidade</th>
                <th scope="col">Valor unitário</th>
              </tr>
            </thead>
            <tbody>
              {(atendimento.itens ?? []).map((i) => (
                <tr key={chaveDoItem(i)}>
                  <td>{nomeDoItem(i)}</td>
                  <td>{i.quantidade}</td>
                  <td>{reais(i.valorUnitario ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="atendimento__total">
            Total: <strong>{reais(atendimento.total ?? 0)}</strong>
          </p>
          {podeEditar && (
            <Botao variante="secundaria" onClick={abrirEdicao}>
              Alterar registro
            </Botao>
          )}
        </Cartao>
      )}

      {atendimento && editando && (
        <Cartao titulo="Alterar registro" subtitulo="Toda alteração depois de finalizado fica na auditoria.">
          <form className="atendimento__formulario" onSubmit={salvarEdicao} aria-label="Alterar atendimento">
            <label className="admin__selecao">
              Procedimentos realizados
              <textarea value={procedimentos} onChange={(e) => setProcedimentos(e.target.value)} rows={4} required />
            </label>
            <label className="admin__selecao">
              Observações clínicas
              <textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={3} />
            </label>
            <Campo
              rotulo="Justificativa"
              ajuda="Pelo menos 10 caracteres."
              value={justificativa}
              onChange={(e) => setJustificativa(e.target.value)}
              minLength={10}
              required
            />
            <div className="admin__acoes">
              <Botao type="submit" carregando={salvando}>
                Salvar alteração
              </Botao>
              <Botao variante="texto" onClick={() => setEditando(false)}>
                Cancelar
              </Botao>
            </div>
          </form>
        </Cartao>
      )}
    </div>
  );
}
