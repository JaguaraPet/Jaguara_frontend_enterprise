import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { useUsuario } from '../../sessao/useUsuario';
import { marcarMudanca } from '../../layout/EmJanela';
import '../admin/admin.css';
import './indicadores.css';
import './atendimento.css';
import { Icone } from '../../componentes/Icone';
import type { NomeIcone } from '../../componentes/icones';
import { IndicadorEtapas, NavegacaoEtapas } from '../../componentes/Etapas';

type Atendimento = components['schemas']['Atendimento'];
type Servico = components['schemas']['Servico'];
type Produto = components['schemas']['Produto'];
type Detalhe = components['schemas']['AgendamentoDetalhe'];
type Perfil = components['schemas']['PerfilPetEmpresa'];
type Categoria = Detalhe['categoria'];

/** Data de hoje em Brasília (AAAA-MM-DD), para a aplicação da vacina e o início da receita. */
const hojeBrasilia = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
const somarDias = (data: string, dias: number) =>
  new Date(new Date(`${data}T12:00:00Z`).getTime() + dias * 86_400_000).toISOString().slice(0, 10);
/** A próxima hora cheia em Brasília (HH:00), para a primeira dose da receita. */
const proximaHoraCheia = () => `${String((new Date(Date.now() - 3 * 3_600_000).getUTCHours() + 1) % 24).padStart(2, '0')}:00`;
const dataCurta = (iso?: string) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : '');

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
const VIAS = ['Oral', 'Tópica', 'Subcutânea', 'Intramuscular', 'Intravenosa', 'Oftálmica', 'Otológica', 'Inalatória'];
const INTERVALOS = [
  { horas: 6, rotulo: 'A cada 6 h' },
  { horas: 8, rotulo: 'A cada 8 h' },
  { horas: 12, rotulo: 'A cada 12 h' },
  { horas: 24, rotulo: '1 vez ao dia' },
];

const ATALHOS_DOSE = [
  { rotulo: 'Em 21 dias', dias: 21 },
  { rotulo: 'Em 30 dias', dias: 30 },
  { rotulo: 'Em 6 meses', dias: 182 },
  { rotulo: 'Em 1 ano', dias: 365 },
];

/** Nomes comuns, só como sugestão: a clínica pode escrever qualquer vacina. */
const VACINAS_COMUNS = [
  'V8',
  'V10',
  'Antirrábica',
  'Gripe canina (tosse dos canis)',
  'Giárdia',
  'Leishmaniose',
  'V3 felina',
  'V4 felina',
  'V5 felina',
  'FeLV',
];

/**
 * Procedimentos mais comuns por tipo de serviço: um toque escreve no registro e outro tira. O
 * texto continua livre para completar.
 */
const PROCEDIMENTOS: Record<Categoria, string[]> = {
  BANHO_TOSA: ['Banho', 'Tosa higiênica', 'Tosa na máquina', 'Tosa na tesoura', 'Corte de unhas', 'Limpeza de ouvidos', 'Escovação dos dentes', 'Hidratação'],
  CONSULTA: ['Anamnese', 'Exame físico', 'Ausculta', 'Aferição de temperatura', 'Avaliação de pele e pelos', 'Orientação ao tutor', 'Retorno agendado'],
  VACINACAO: ['Avaliação antes da vacina', 'Aplicação da vacina', 'Orientação depois da vacina'],
  EXAME: ['Coleta de sangue', 'Coleta de urina', 'Coleta de fezes', 'Ultrassom', 'Raio-X', 'Exame de pele'],
  CIRURGIA: ['Avaliação antes da cirurgia', 'Anestesia', 'Cirurgia', 'Curativo', 'Orientação do pós-operatório'],
  HOSPEDAGEM: ['Alimentação', 'Passeio', 'Medicação', 'Brincadeiras'],
  CRECHE: ['Alimentação', 'Passeio', 'Socialização', 'Descanso'],
  PET_SITTER: ['Alimentação', 'Passeio', 'Troca da água', 'Limpeza', 'Medicação'],
  OUTRO: ['Avaliação', 'Orientação ao tutor'],
};

const ICONE_CATEGORIA: Record<Categoria, NomeIcone> = {
  CONSULTA: 'stethoscope',
  EXAME: 'file-document-outline',
  CIRURGIA: 'medical-bag',
  VACINACAO: 'needle',
  BANHO_TOSA: 'paw',
  HOSPEDAGEM: 'bed',
  PET_SITTER: 'home-heart',
  CRECHE: 'account-group-outline',
  OUTRO: 'paw',
};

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

type Passo = 'feito' | 'saude' | 'cobranca' | 'revisao';
const TITULO_PASSO: Record<Passo, string> = {
  feito: 'O que foi feito',
  saude: 'Carteira de saúde',
  cobranca: 'Cobrança',
  revisao: 'Revisão',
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

const quandoLegivel = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
    : '';

/** Tira ou põe um procedimento da lista escrita (uma linha por procedimento). */
function alternarLinha(texto: string, linha: string): string {
  const linhas = texto.split('\n').map((l) => l.trim()).filter(Boolean);
  return (linhas.includes(linha) ? linhas.filter((l) => l !== linha) : [...linhas, linha]).join('\n');
}

/**
 * Registrar serviços e atendimento (UC-23, RN27, RN28), em janela por cima da agenda. A ficha do
 * pet fica no topo (alergias, carteira liberada, remédios em uso), e o registro vai em etapas:
 * o que foi feito, a carteira de saúde (vacina, exame e receita vão para o app do tutor), a
 * cobrança com o total e a revisão de tudo antes de finalizar.
 */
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
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [ultimoPeso, setUltimoPeso] = useState<{ pesoKg: number; data: string } | null>(null);
  const [vacina, setVacina] = useState<DadosVacina>({ nome: '', fabricante: '', lote: '', proximaDose: '' });
  const [aplicouVacina, setAplicouVacina] = useState(false);
  const [exame, setExame] = useState<DadosExame>({ tipo: '', laboratorio: '', resultado: '' });
  const [receitas, setReceitas] = useState<DadosReceita[]>([{ ...RECEITA_VAZIA }]);
  /** Depois de finalizar: o que foi para a carteira do pet, para mostrar no resumo. */
  const [levado, setLevado] = useState<string[] | null>(null);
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

  // A ficha do pet (foto, espécie, idade, remédios em uso e últimas vacinas) e o último peso.
  const petId = detalhe?.petId;
  useEffect(() => {
    if (!petId || !empresaId) return;
    let ativo = true;
    void api
      .GET('/empresas/{empresaId}/pets/{petId}/perfil', { params: { path: { empresaId, petId } } })
      .then(({ data }) => {
        if (ativo && data) setPerfil(data);
      })
      .catch(() => undefined);
    void api
      .GET('/pets/{petId}/pesos', { params: { path: { petId } } })
      .then(({ data }) => {
        const ultimo = data?.pesos?.at(-1);
        if (ativo && ultimo) setUltimoPeso({ pesoKg: ultimo.pesoKg, data: ultimo.data });
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [petId, empresaId]);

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

  const categoria: Categoria = detalhe?.categoria ?? 'OUTRO';
  const temSaude = !!detalhe?.podeRegistrarSaude;
  const comVacina = temSaude && (categoria === 'VACINACAO' || aplicouVacina);

  // O registro vai em etapas curtas; a da carteira de saúde só aparece quando o pet está liberado.
  const [etapa, setEtapa] = useState(0);
  const passos: Passo[] = temSaude ? ['feito', 'saude', 'cobranca', 'revisao'] : ['feito', 'cobranca', 'revisao'];
  const passo = passos[Math.min(etapa, passos.length - 1)];

  const pesoKg = peso.trim() ? Number(peso.trim().replace(',', '.')) : undefined;
  const pesoInvalido = pesoKg !== undefined && !(pesoKg > 0 && pesoKg <= 200 && /^\d{1,3}([.,]\d{1,2})?$/.test(peso.trim()));

  function continuar() {
    if (passo === 'feito' && !procedimentos.trim()) {
      setAviso({ tipo: 'erro', titulo: 'Descreva os procedimentos realizados', mensagem: 'Toque nos mais comuns ou escreva com as suas palavras.' });
      return;
    }
    if (passo === 'feito' && pesoInvalido) {
      setAviso({ tipo: 'erro', titulo: 'Confira o peso', mensagem: 'Informe o peso em kg, até 200, com no máximo duas casas (ex.: 29,5).' });
      return;
    }
    if (passo === 'cobranca' && itens.length === 0) {
      setAviso({ tipo: 'erro', titulo: 'Inclua ao menos um serviço' });
      return;
    }
    setAviso(null);
    setEtapa(etapa + 1);
  }

  const receitasValidas = receitas.filter((r) => r.medicamento.trim() && r.dosagem.trim());

  /** O que vai para a carteira do pet e o tutor vê no app, para a revisão e o resumo final. */
  function vaiParaACarteira(): string[] {
    if (!temSaude) return [];
    const lista: string[] = [];
    if (pesoKg !== undefined && !pesoInvalido) lista.push(`Peso de ${peso.trim()} kg na curva de peso`);
    if (comVacina && vacina.nome.trim()) {
      lista.push(
        `${/^vacina/i.test(vacina.nome.trim()) ? '' : 'Vacina '}${vacina.nome.trim()}${vacina.lote.trim() ? `, lote ${vacina.lote.trim()}` : ''}${vacina.proximaDose ? `, próxima dose em ${dataCurta(vacina.proximaDose)} com lembrete` : ''}`,
      );
    }
    if (categoria === 'EXAME' && exame.tipo.trim()) lista.push(`Exame ${exame.tipo.trim()}${exame.resultado.trim() ? ' com o resultado' : ''}`);
    for (const r of receitasValidas) {
      lista.push(`${r.medicamento.trim()}: ${r.dosagem.trim()}, ${INTERVALOS.find((i) => i.horas === r.intervaloHoras)?.rotulo.toLowerCase() ?? `a cada ${r.intervaloHoras} h`}, por ${r.dias} ${r.dias === 1 ? 'dia' : 'dias'}, com os lembretes das doses`);
    }
    return lista;
  }

  async function registrarSaude(): Promise<string[]> {
    if (!detalhe?.podeRegistrarSaude) return [];
    const petId = detalhe.petId;
    const quem = `${detalhe.profissionalNome ?? 'Equipe'} · ${detalhe.empresaNome}`;
    const hoje = hojeBrasilia();
    const feitos: string[] = [];
    if (comVacina && vacina.nome.trim()) {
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
    for (const receita of receitasValidas) {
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
          horaPrimeiraDose: proximaHoraCheia(),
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

  const servicoAgendado = detalhe?.servicoId ?? contexto.servicoId;
  const nomeServico = (id?: string) => servicos.find((s) => s.id === id)?.nome ?? (id === contexto.servicoId ? contexto.servicoNome : undefined) ?? (id === detalhe?.servicoId ? detalhe?.servicoNome : undefined) ?? 'Serviço';
  const nomeDoItem = (i: { servicoId?: string; produtoId?: string }) =>
    i.produtoId ? (produtos.find((p) => p.id === i.produtoId)?.nome ?? 'Produto') : nomeServico(i.servicoId);
  const precoDoItem = (i: { servicoId?: string; produtoId?: string }) =>
    i.produtoId ? (produtos.find((p) => p.id === i.produtoId)?.preco ?? 0) : (servicos.find((s) => s.id === i.servicoId)?.preco ?? 0);
  const totalEstimado = itens.reduce((soma, i) => soma + precoDoItem(i) * i.quantidade, 0);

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
    // Enter num campo antes do fim só avança a etapa.
    if (passo !== 'revisao') {
      continuar();
      return;
    }
    if (itens.length === 0) {
      setAviso({ tipo: 'erro', titulo: 'Inclua ao menos um serviço' });
      return;
    }
    setSalvando(true);
    const vaiPara = vaiParaACarteira();
    const { data, error } = await api.POST('/agendamentos/{agendamentoId}/atendimento', {
      params: { path: { agendamentoId } },
      body: {
        procedimentosRealizados: procedimentos,
        observacoesClinicas: observacoes || undefined,
        atendidoEm: new Date(atendidoEm || atendidoPadrao).toISOString(),
        ...(pesoKg !== undefined && temSaude ? { pesoKg } : {}),
        itens: itens.map((i) => ({
          ...(i.produtoId ? { produtoId: i.produtoId } : { servicoId: i.servicoId }),
          quantidade: i.quantidade,
          observacao: i.observacao || undefined,
        })),
      },
    });
    if (error) {
      setSalvando(false);
      setAviso({ tipo: 'erro', titulo: 'Atendimento não registrado', mensagem: mensagemDoErro(error) });
      return;
    }
    const feitos = await registrarSaude();
    setSalvando(false);
    // A agenda atrás da janela busca de novo ao fechar (o horário vira "realizado").
    marcarMudanca();
    setAtendimento(data);
    setLevado(vaiPara);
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
    setAviso(null);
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
    marcarMudanca();
    setAtendimento(data);
    setEditando(false);
    setAviso({ tipo: 'sucesso', titulo: 'Atendimento alterado', mensagem: 'A alteração foi registrada na auditoria.' });
  }

  const petNome = detalhe?.petNome ?? contexto.petNome;
  const servicoNome = detalhe?.servicoNome ?? contexto.servicoNome;
  const sobrePet = [
    perfil?.especie,
    perfil?.raca,
    perfil?.sexo ? (perfil.sexo === 'FEMEA' ? 'fêmea' : 'macho') : undefined,
    perfil?.idade === undefined ? undefined : perfil.idade === 1 ? '1 ano' : `${perfil.idade} anos`,
  ].filter(Boolean);
  const emUso = (perfil?.medicamentos ?? []).filter((m) => m.status === 'ATIVO');
  const ultimaVacina = [...(perfil?.vacinas ?? [])].sort((a, b) => (b.dataAplicacao ?? '').localeCompare(a.dataAplicacao ?? ''))[0];
  const alergias = detalhe?.alergias ?? [];
  const resumoDoQueVai = vaiParaACarteira();

  return (
    <div className="pagina pagina--formulario atendimento">
      <h1>{petNome ? `Atendimento · ${petNome}` : 'Atendimento'}</h1>

      {/* Ficha do pet: o que a equipe precisa saber antes de mexer no animal. */}
      <section className="atendimento__ficha" aria-label="Ficha do pet">
        <div className="atendimento__foto" aria-hidden="true">
          {perfil?.fotoUrl ? <img src={perfil.fotoUrl} alt="" /> : <Icone nome={ICONE_CATEGORIA[categoria]} tamanho={28} />}
        </div>
        <div className="atendimento__ficha-texto">
          <p className="atendimento__contexto">
            <strong>{[petNome, servicoNome].filter(Boolean).join(' · ')}</strong>
          </p>
          <p className="atendimento__ficha-linha">
            {[
              quandoLegivel(inicioDoHorario),
              detalhe?.profissionalNome ? `com ${detalhe.profissionalNome}` : undefined,
              detalhe?.tutorNome ? `tutor: ${detalhe.tutorNome}` : undefined,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {sobrePet.length > 0 && <p className="atendimento__ficha-linha">{sobrePet.join(' · ')}</p>}
          <div className="atendimento__selos">
            {detalhe &&
              (temSaude ? (
                <span className="atendimento__selo atendimento__selo--ok">
                  <Icone nome="shield-check-outline" tamanho={14} /> Carteira de saúde liberada
                </span>
              ) : (
                <span className="atendimento__selo">
                  <Icone nome="information-variant" tamanho={14} /> Carteira de saúde não liberada
                </span>
              ))}
            {detalhe?.plano && (
              <span className="atendimento__selo">
                <Icone nome="crown-outline" tamanho={14} /> {detalhe.plano}
              </span>
            )}
            {ultimoPeso && (
              <span className="atendimento__selo">
                <Icone nome="scale-bathroom" tamanho={14} /> {String(ultimoPeso.pesoKg).replace('.', ',')} kg em {dataCurta(ultimoPeso.data)}
              </span>
            )}
            {ultimaVacina?.nomeVacina && (
              <span className="atendimento__selo">
                <Icone nome="needle" tamanho={14} /> {ultimaVacina.nomeVacina} em {dataCurta(ultimaVacina.dataAplicacao)}
              </span>
            )}
          </div>
        </div>
      </section>

      {alergias.length > 0 && (
        <Alerta tipo="erro" titulo={`Alergias e restrições: ${alergias.join('; ')}`} mensagem="Confira antes de aplicar qualquer produto ou remédio." />
      )}
      {emUso.length > 0 && (
        <Alerta
          tipo="info"
          titulo="Remédios em uso"
          mensagem={emUso.map((m) => `${m.medicamento}${m.dosagem ? ` (${m.dosagem})` : ''}`).join('; ')}
        />
      )}
      {(detalhe?.visita?.length ?? 0) > 1 && (
        <p className="atendimento__nota">
          Visita com {detalhe!.visita!.length} serviços: {detalhe!.visita!.map((v) => v.servico).join(', ')}. Cada um tem o próprio registro.
        </p>
      )}

      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      {atendimento === undefined && <p role="status">Carregando…</p>}

      {atendimento === null && antesDoHorario && (
        <Alerta tipo="info" titulo={`O atendimento é no dia ${diaDoHorario}`} mensagem="O registro abre no dia agendado." />
      )}

      {atendimento === null && !antesDoHorario &&
        (podeEditar ? (
          <form className="atendimento__formulario" onSubmit={registrar} aria-label="Registrar atendimento">
            <IndicadorEtapas etapas={passos.map((p) => TITULO_PASSO[p])} atual={etapa} rotulo="Etapas do registro" />

            {passo === 'feito' && (
              <div className="etapas__conteudo">
                <div className="atendimento__quando">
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
                  <Botao variante="texto" onClick={() => setAtendidoEm(paraCampo(new Date()))}>
                    <Icone nome="clock-outline" tamanho={16} /> Agora
                  </Botao>
                </div>

                <div className="atendimento__bloco">
                  <span className="atendimento__rotulo" id="atalhos-procedimentos">
                    Mais comuns neste atendimento
                  </span>
                  <div className="atendimento__fichas" role="group" aria-labelledby="atalhos-procedimentos">
                    {PROCEDIMENTOS[categoria].map((p) => {
                      const marcado = procedimentos.split('\n').map((l) => l.trim()).includes(p);
                      return (
                        <button key={p} type="button" aria-pressed={marcado} onClick={() => setProcedimentos((t) => alternarLinha(t, p))}>
                          {marcado && <Icone nome="check" tamanho={14} />} {p}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="admin__selecao">
                  Procedimentos realizados
                  <textarea
                    value={procedimentos}
                    onChange={(e) => setProcedimentos(e.target.value)}
                    rows={4}
                    placeholder="Um por linha. Toque nos mais comuns acima ou escreva."
                    required
                  />
                </label>
                <label className="admin__selecao">
                  Observações clínicas (opcional)
                  <textarea
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    rows={3}
                    placeholder="Ex.: pele sensível no dorso; tutor relatou coceira há uma semana."
                  />
                </label>
                {/* O peso vai para a curva do tutor, marcado como pesado na clínica (com a edição clínica). */}
                {temSaude && (
                  <Campo
                    rotulo="Peso do pet hoje (kg, opcional)"
                    inputMode="decimal"
                    value={peso}
                    placeholder={ultimoPeso ? `Último: ${String(ultimoPeso.pesoKg).replace('.', ',')}` : 'Ex.: 12,4'}
                    onChange={(e) => setPeso(e.target.value)}
                    erro={pesoInvalido ? 'Até 200 kg, com no máximo duas casas.' : undefined}
                    ajuda="Vai para a curva de peso no app do tutor, marcado como pesado na clínica."
                  />
                )}

                {detalhe && !temSaude && (
                  <Alerta
                    tipo="info"
                    titulo="A carteira de saúde deste pet não está liberada para a empresa"
                    mensagem="O atendimento fica registrado. Para a vacina, o exame, a receita e o peso irem direto para o app do tutor, peça a ele para compartilhar o pet com a empresa marcando Registrar na saúde."
                  />
                )}
              </div>
            )}

            {passo === 'saude' && (
              <div className="etapas__conteudo">
                {categoria !== 'VACINACAO' && (
                  <label className="atendimento__opcao">
                    <input type="checkbox" checked={aplicouVacina} onChange={(e) => setAplicouVacina(e.target.checked)} />
                    Também apliquei uma vacina
                  </label>
                )}

                {comVacina && (
                  <fieldset className="atendimento__saude">
                    <legend>
                      <Icone nome="needle" tamanho={16} /> Vacina aplicada · vai para a carteira com o selo da empresa
                    </legend>
                    <div className="atendimento__grade">
                      <Campo
                        rotulo="Vacina"
                        list="vacinas-comuns"
                        value={vacina.nome}
                        onChange={(e) => setVacina({ ...vacina, nome: e.target.value })}
                      />
                      <datalist id="vacinas-comuns">
                        {VACINAS_COMUNS.map((v) => (
                          <option key={v} value={v} />
                        ))}
                      </datalist>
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
                          aria-pressed={vacina.proximaDose === somarDias(hojeBrasilia(), a.dias)}
                          onClick={() => setVacina({ ...vacina, proximaDose: somarDias(hojeBrasilia(), a.dias) })}
                        >
                          {a.rotulo}
                        </button>
                      ))}
                    </div>
                    <p className="atendimento__nota">O tutor recebe o lembrete da próxima dose um dia antes.</p>
                  </fieldset>
                )}

                {categoria === 'EXAME' && (
                  <fieldset className="atendimento__saude">
                    <legend>
                      <Icone nome="file-document-outline" tamanho={16} /> Resultado do exame · vai para a carteira do pet
                    </legend>
                    <div className="atendimento__grade">
                      <Campo rotulo="Exame" value={exame.tipo} onChange={(e) => setExame({ ...exame, tipo: e.target.value })} />
                      <Campo
                        rotulo="Laboratório"
                        value={exame.laboratorio}
                        placeholder={detalhe?.empresaNome}
                        onChange={(e) => setExame({ ...exame, laboratorio: e.target.value })}
                      />
                    </div>
                    <label className="admin__selecao">
                      Resultado (opcional, pode ser preenchido depois)
                      <textarea value={exame.resultado} onChange={(e) => setExame({ ...exame, resultado: e.target.value })} rows={3} />
                    </label>
                  </fieldset>
                )}

                {categoria !== 'VACINACAO' && (
                  <fieldset className="atendimento__saude">
                    <legend>
                      <Icone nome="pill" tamanho={16} /> Receita (opcional) · cada remédio vira um tratamento com lembretes no app do tutor
                    </legend>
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
                          <label className="admin__selecao">
                            Via
                            <select value={receita.via} onChange={(e) => mudarReceita(i, { via: e.target.value })}>
                              {VIAS.map((v) => (
                                <option key={v} value={v}>
                                  {v}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="admin__selecao">
                            Frequência
                            <select
                              value={receita.intervaloHoras}
                              onChange={(e) => mudarReceita(i, { intervaloHoras: Number(e.target.value) })}
                            >
                              {INTERVALOS.map((o) => (
                                <option key={o.horas} value={o.horas}>
                                  {o.rotulo}
                                </option>
                              ))}
                            </select>
                          </label>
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
                      <div className="atendimento__item-nome">
                        <strong>
                          {item.produtoId && <Icone nome="package-variant-closed" tamanho={16} />} {nomeDoItem(item)}
                        </strong>
                        <span>
                          {reais(precoDoItem(item))}
                          {item.servicoId === servicoAgendado ? ' · serviço agendado' : ''}
                        </span>
                      </div>
                      <div className="atendimento__quantidade" role="group" aria-label={`Quantidade de ${nomeDoItem(item)}`}>
                        <button
                          type="button"
                          aria-label="Menos um"
                          disabled={item.quantidade <= 1}
                          onClick={() => alterarItem(n, { quantidade: Math.max(1, item.quantidade - 1) })}
                        >
                          −
                        </button>
                        <Campo
                          rotulo="Quantidade"
                          type="number"
                          min={1}
                          value={item.quantidade}
                          onChange={(e) => alterarItem(n, { quantidade: Math.max(1, Number(e.target.value)) })}
                        />
                        <button type="button" aria-label="Mais um" onClick={() => alterarItem(n, { quantidade: item.quantidade + 1 })}>
                          +
                        </button>
                      </div>
                      <Campo rotulo="Observação" value={item.observacao} onChange={(e) => alterarItem(n, { observacao: e.target.value })} />
                      <span className="atendimento__subtotal">{reais(precoDoItem(item) * item.quantidade)}</span>
                      {(item.produtoId || item.servicoId !== servicoAgendado) && (
                        <Botao variante="texto" aria-label={`Tirar ${nomeDoItem(item)}`} onClick={() => setItens(itens.filter((_, i) => i !== n))}>
                          <Icone nome="delete-outline" tamanho={18} />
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
                  <p className="atendimento__total">
                    Total estimado: <strong>{reais(totalEstimado)}</strong>
                  </p>
                  <p className="atendimento__nota">
                    O serviço agendado sai pelo preço combinado no agendamento{detalhe?.plano ? ` (coberto pelo ${detalhe.plano}, se for o caso)` : ''}; o total final aparece ao registrar.
                  </p>
                </fieldset>
              </div>
            )}

            {passo === 'revisao' && (
              <div className="etapas__conteudo atendimento__revisao">
                <section>
                  <h3>
                    <Icone nome="file-document-outline" tamanho={18} /> No registro do atendimento
                  </h3>
                  <p className="atendimento__nota">{quandoLegivel(new Date(atendidoEm || atendidoPadrao).toISOString())}</p>
                  <ul>
                    {procedimentos
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                  </ul>
                  {observacoes.trim() && <p className="atendimento__nota">Observações: {observacoes.trim()}</p>}
                </section>
                <section>
                  <h3>
                    <Icone nome="paw" tamanho={18} /> Na carteira do pet, no app do tutor
                  </h3>
                  {resumoDoQueVai.length ? (
                    <ul>
                      {resumoDoQueVai.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="atendimento__nota">
                      {temSaude ? 'Nada de vacina, exame, receita ou peso neste atendimento.' : 'A carteira de saúde não está liberada: o tutor vê só o atendimento realizado.'}
                    </p>
                  )}
                </section>
                <section>
                  <h3>
                    <Icone nome="cash-multiple" tamanho={18} /> Na conta
                  </h3>
                  <ul>
                    {itens.map((i) => (
                      <li key={chaveDoItem(i)}>
                        {i.quantidade}× {nomeDoItem(i)} · {reais(precoDoItem(i) * i.quantidade)}
                      </li>
                    ))}
                  </ul>
                  <p className="atendimento__total">
                    Total estimado: <strong>{reais(totalEstimado)}</strong>
                  </p>
                </section>
              </div>
            )}

            <NavegacaoEtapas
              atual={etapa}
              total={passos.length}
              aoVoltar={() => {
                setAviso(null);
                setEtapa(etapa - 1);
              }}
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
        <section className="atendimento__finalizado" aria-label="Atendimento finalizado">
          <div className="atendimento__finalizado-topo">
            <Icone nome="check-circle" tamanho={28} />
            <div>
              <h2>Atendimento finalizado</h2>
              {atendimento.finalizadoEm && <p className="atendimento__nota">{new Date(atendimento.finalizadoEm).toLocaleString('pt-BR')}</p>}
            </div>
          </div>
          <dl className="admin__detalhes">
            <dt>Procedimentos</dt>
            <dd className="atendimento__quebra">{atendimento.procedimentosRealizados}</dd>
            <dt>Observações</dt>
            <dd className="atendimento__quebra">{atendimento.observacoesClinicas || '-'}</dd>
          </dl>
          {levado && levado.length > 0 && (
            <>
              <h3 className="atendimento__subtitulo">Foi para o app do tutor</h3>
              <ul className="atendimento__levado">
                {levado.map((l) => (
                  <li key={l}>
                    <Icone nome="check" tamanho={14} /> {l}
                  </li>
                ))}
              </ul>
            </>
          )}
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
          <p className="atendimento__nota">A cobrança fica em Pagamentos; o tutor também pode pagar pelo app.</p>
          {podeEditar && (
            <Botao variante="secundaria" onClick={abrirEdicao}>
              <Icone nome="pencil-outline" tamanho={16} /> Alterar registro
            </Botao>
          )}
        </section>
      )}

      {atendimento && editando && (
        <section className="atendimento__finalizado" aria-label="Alterar registro">
          <h2>Alterar registro</h2>
          <p className="atendimento__nota">Toda alteração depois de finalizado fica na auditoria, com a justificativa.</p>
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
        </section>
      )}
    </div>
  );
}
