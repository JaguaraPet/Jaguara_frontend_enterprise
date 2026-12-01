import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Dialogo } from '../../componentes';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { mensagemDoErro } from '../admin/erros';
import { useUsuario } from '../../sessao/useUsuario';
import { MOTIVO, SECAO, TIPO_ITEM, dataBr } from './pets';
import '../admin/admin.css';
import '../admin/logs.css';
import './pets.css';
import { Icone } from '../../componentes/Icone';
import { Abas } from '../../componentes/Abas';
import { PacotesDoPet } from './PacotesDoPet';
import { PlanosDoPet } from './PlanosDoPet';
import { DiaADiaDoPet } from './DiaADiaDoPet';
import { TurmaDoPet } from './PetsDaTurma';
import { CartaoComHistorico, HistoricoDoPet } from './HistoricoDoPet';
import type { SecaoDoHistorico } from './HistoricoDoPet';
import type { Servico } from './itensCatalogo';
import { reais } from './itensCatalogo';

type Perfil = components['schemas']['PerfilPetEmpresa'];
type Item = components['schemas']['ItemLinhaDoTempo'];
type Exame = components['schemas']['Exame'];
type Gravidade = 'LEVE' | 'MODERADA' | 'GRAVE';
type TipoAlergia = 'ALERGIA' | 'RESTRICAO_ALIMENTAR' | 'RESTRICAO_MEDICAMENTOSA' | 'OUTRA';
type Aviso = { tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string };

const GRAVIDADE: Record<string, string> = { LEVE: 'leve', MODERADA: 'moderada', GRAVE: 'grave' };

const VIAS = ['Oral', 'Tópica', 'Injetável', 'Ocular', 'Otológica', 'Inalatória', 'Outra'];

const VACINA_VAZIA = { nomeVacina: '', dataAplicacao: '', dataProximaDose: '', responsavelAplicacao: '', lote: '' };
const MEDICAMENTO_VAZIO = {
  medicamento: '',
  dosagem: '',
  viaAdministracao: 'Oral',
  intervaloHoras: '12',
  dataInicio: '',
  dataFim: '',
  horaPrimeiraDose: '08:00',
};

/**
 * Perfil do pet para a empresa (UC-22, RN26): só as seções liberadas pelo tutor, a linha do
 * tempo (UC-35) e, com a edição clínica liberada, o registro de exames (UC-36) e alergias (UC-37).
 */
export function PerfilPet() {
  const { petId = '' } = useParams();
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeEditar = usuario?.permissoes.includes('atendimento:editar') ?? false;
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [linha, setLinha] = useState<Item[] | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [versao, setVersao] = useState(0);
  const [exame, setExame] = useState({ tipo: '', data: '', resultado: '' });
  const [registrando, setRegistrando] = useState<'exame' | 'alergia' | 'vacina' | 'medicamento' | null>(null);
  const [vacina, setVacina] = useState(VACINA_VAZIA);
  const [medicamento, setMedicamento] = useState(MEDICAMENTO_VAZIO);
  const [salvandoNovo, setSalvandoNovo] = useState(false);
  // Linha do tempo do mais recente ao mais antigo, em páginas como as outras listas.
  const linhaRecente = useMemo(() => [...(linha ?? [])].reverse(), [linha]);
  // Filtros da linha do tempo: tipo, texto e período, como nas outras tabelas.
  const [aba, setAba] = useState<'saude' | 'dia' | 'linha' | 'pacotes'>('saude');
  /** Cartão cujo histórico completo está aberto na janela. */
  const [historico, setHistorico] = useState<SecaoDoHistorico | null>(null);
  // Serviços por diária da empresa: com eles, o pet ganha a aba de pacotes de diárias.
  const [servicosDiaria, setServicosDiaria] = useState<Servico[]>([]);
  useEffect(() => {
    if (!empresaId) return;
    let vivo = true;
    void api
      .GET('/empresas/{empresaId}/servicos', { params: { path: { empresaId } } })
      .then(({ data }) => {
        if (vivo) setServicosDiaria((data ?? []).filter((s) => s.ativo !== false && s.cobranca === 'POR_DIARIA'));
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [empresaId]);
  // A empresa tem planos mensais: o pet ganha a aba para assinar e acompanhar.
  const [temPlanos, setTemPlanos] = useState(false);
  useEffect(() => {
    if (!empresaId) return;
    let vivo = true;
    void api
      .GET('/empresas/{empresaId}/planos', { params: { path: { empresaId } } })
      .then(({ data }) => {
        if (vivo) setTemPlanos((data ?? []).length > 0);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [empresaId]);
  const [tipoLinha, setTipoLinha] = useState('');
  const [buscaLinha, setBuscaLinha] = useState('');
  const [deLinha, setDeLinha] = useState('');
  const [ateLinha, setAteLinha] = useState('');
  const tiposNaLinha = useMemo(() => [...new Set(linhaRecente.map((i) => i.tipo ?? ''))].filter(Boolean), [linhaRecente]);
  const linhaFiltrada = useMemo(() => {
    const termo = buscaLinha.trim().toLowerCase();
    return linhaRecente.filter((i) => {
      const dia = (i.data ?? '').slice(0, 10);
      return (
        (!tipoLinha || i.tipo === tipoLinha) &&
        (!termo || (i.titulo ?? '').toLowerCase().includes(termo)) &&
        (!deLinha || dia >= deLinha) &&
        (!ateLinha || dia <= ateLinha)
      );
    });
  }, [linhaRecente, tipoLinha, buscaLinha, deLinha, ateLinha]);
  const paginasLinha = usePaginacao(linhaFiltrada, 10);
  const [exameAberto, setExameAberto] = useState<{ modo: 'alterar' | 'excluir'; exame: Exame } | null>(null);
  const [erroExame, setErroExame] = useState<string | null>(null);
  const [salvandoExame, setSalvandoExame] = useState(false);
  const [alergiaAberta, setAlergiaAberta] = useState<{
    modo: 'alterar' | 'excluir';
    id: string;
    tipo: TipoAlergia;
    descricao: string;
    gravidade: Gravidade;
  } | null>(null);
  const [erroAlergia, setErroAlergia] = useState<string | null>(null);
  const [alergia, setAlergia] = useState<{ tipo: TipoAlergia; descricao: string; gravidade: Gravidade }>({
    tipo: 'ALERGIA',
    descricao: '',
    gravidade: 'LEVE',
  });

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void Promise.all([
      api.GET('/empresas/{empresaId}/pets/{petId}/perfil', { params: { path: { empresaId, petId } } }),
      api.GET('/pets/{petId}/linha-do-tempo', { params: { path: { petId } } }),
    ]).then(([p, l]) => {
      if (!ativo) return;
      setErro(p.error ? mensagemDoErro(p.error) : null);
      setPerfil(p.data ?? null);
      // Sem o escopo LINHA_DO_TEMPO a API nega (CT-35-02) e a seção não aparece.
      setLinha(l.data ?? null);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, petId, versao]);

  async function registrarExame(evento: FormEvent) {
    evento.preventDefault();
    const { error } = await api.POST('/pets/{petId}/exames', {
      params: { path: { petId } },
      body: {
        tipoExame: exame.tipo,
        dataRealizacao: exame.data,
        ...(exame.resultado ? { resultado: exame.resultado } : {}),
      },
    });
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Exame não registrado', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: 'Exame registrado' },
    );
    if (!error) {
      setExame({ tipo: '', data: '', resultado: '' });
      setRegistrando(null);
      setVersao((v) => v + 1);
    }
  }

  /** Abre o exame completo (laboratório, laudo e observações), para não perder nada ao salvar. */
  async function abrirExame(modo: 'alterar' | 'excluir', id: string) {
    setErroExame(null);
    const { data } = await api.GET('/pets/{petId}/exames', { params: { path: { petId } } });
    const completo = (data ?? []).find((e) => e.id === id);
    if (!completo) {
      setAviso({ tipo: 'erro', titulo: 'Exame não encontrado', mensagem: 'Ele pode ter sido excluído.' });
      setVersao((v) => v + 1);
      return;
    }
    setExameAberto({ modo, exame: completo });
  }

  async function salvarExame(evento: FormEvent) {
    evento.preventDefault();
    if (!exameAberto) return;
    const e = exameAberto.exame;
    setSalvandoExame(true);
    const { error } = await api.PUT('/exames/{exameId}', {
      params: { path: { exameId: e.id! } },
      body: {
        tipoExame: e.tipoExame ?? '',
        dataRealizacao: e.dataRealizacao ?? '',
        ...(e.laboratorio ? { laboratorio: e.laboratorio } : {}),
        ...(e.resultado ? { resultado: e.resultado } : {}),
        ...(e.documentoId ? { documentoId: e.documentoId } : {}),
        ...(e.observacoes ? { observacoes: e.observacoes } : {}),
      },
    });
    setSalvandoExame(false);
    if (error) {
      setErroExame(mensagemDoErro(error));
      return;
    }
    setExameAberto(null);
    setAviso({ tipo: 'sucesso', titulo: 'Exame alterado' });
    setVersao((v) => v + 1);
  }

  async function excluirExame() {
    if (!exameAberto) return;
    setSalvandoExame(true);
    const { error } = await api.DELETE('/exames/{exameId}', { params: { path: { exameId: exameAberto.exame.id! } } });
    setSalvandoExame(false);
    if (error) {
      setErroExame(mensagemDoErro(error));
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `Exame ${exameAberto.exame.tipoExame} excluído do histórico` });
    setExameAberto(null);
    setVersao((v) => v + 1);
  }

  async function salvarAlergia(evento: FormEvent) {
    evento.preventDefault();
    if (!alergiaAberta) return;
    setSalvandoExame(true);
    const { error } = await api.PATCH('/alergias/{alergiaId}', {
      params: { path: { alergiaId: alergiaAberta.id } },
      body: { tipo: alergiaAberta.tipo, descricao: alergiaAberta.descricao, gravidade: alergiaAberta.gravidade },
    });
    setSalvandoExame(false);
    if (error) {
      setErroAlergia(mensagemDoErro(error));
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: 'Alergia alterada' });
    setAlergiaAberta(null);
    setVersao((v) => v + 1);
  }

  async function excluirAlergia() {
    if (!alergiaAberta) return;
    setSalvandoExame(true);
    const { error } = await api.DELETE('/alergias/{alergiaId}', { params: { path: { alergiaId: alergiaAberta.id } } });
    setSalvandoExame(false);
    if (error) {
      setErroAlergia(mensagemDoErro(error));
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `Alergia ${alergiaAberta.descricao} excluída` });
    setAlergiaAberta(null);
    setVersao((v) => v + 1);
  }

  /** Vacina aplicada pela empresa (UC-13): precisa do escopo de vacinas com edição clínica (RN15). */
  async function registrarVacina(evento: FormEvent) {
    evento.preventDefault();
    setSalvandoNovo(true);
    const { error } = await api.POST('/pets/{petId}/vacinacoes', {
      params: { path: { petId } },
      body: {
        nomeVacina: vacina.nomeVacina,
        dataAplicacao: vacina.dataAplicacao,
        responsavelAplicacao: vacina.responsavelAplicacao,
        ...(vacina.dataProximaDose ? { dataProximaDose: vacina.dataProximaDose } : {}),
        ...(vacina.lote ? { lote: vacina.lote } : {}),
      },
    });
    setSalvandoNovo(false);
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Vacina não registrada', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: `Vacina ${vacina.nomeVacina} registrada` },
    );
    if (!error) {
      setVacina(VACINA_VAZIA);
      setRegistrando(null);
      setVersao((v) => v + 1);
    }
  }

  /** Medicamento receitado pela empresa (UC-14): os lembretes das doses vão para o tutor. */
  async function registrarMedicamento(evento: FormEvent) {
    evento.preventDefault();
    setSalvandoNovo(true);
    const { error } = await api.POST('/pets/{petId}/tratamentos', {
      params: { path: { petId } },
      body: {
        medicamento: medicamento.medicamento,
        dosagem: medicamento.dosagem,
        viaAdministracao: medicamento.viaAdministracao,
        intervaloHoras: Number(medicamento.intervaloHoras),
        dataInicio: medicamento.dataInicio,
        horaPrimeiraDose: medicamento.horaPrimeiraDose,
        ...(medicamento.dataFim ? { dataFim: medicamento.dataFim } : {}),
      },
    });
    setSalvandoNovo(false);
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Medicamento não registrado', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: `Medicamento ${medicamento.medicamento} registrado` },
    );
    if (!error) {
      setMedicamento(MEDICAMENTO_VAZIO);
      setRegistrando(null);
      setVersao((v) => v + 1);
    }
  }

  async function registrarAlergia(evento: FormEvent) {
    evento.preventDefault();
    const { error } = await api.POST('/pets/{petId}/alergias', { params: { path: { petId } }, body: alergia });
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Alergia não registrada', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: 'Alergia registrada' },
    );
    if (!error) {
      setAlergia({ tipo: 'ALERGIA', descricao: '', gravidade: 'LEVE' });
      setRegistrando(null);
      setVersao((v) => v + 1);
    }
  }

  if (erro) {
    return (
      <div className="pagina">
        <p>
          <Link className="botao-link botao-link--discreto" to="/pets"><Icone nome="arrow-left" tamanho={18} />Pets vinculados</Link>
        </p>
        <Alerta tipo="erro" titulo="Perfil indisponível" mensagem={erro} />
      </div>
    );
  }
  if (!perfil) return <p role="status">Carregando…</p>;

  const graves = (perfil.alergias ?? []).filter((a) => a.gravidade === 'GRAVE');
  const liberada = (s: string) => perfil.secoes.includes(s as never);
  // Peso, alimentação e rotinas que o tutor liberou: só para ver, numa aba própria.
  const diaADia = ['peso', 'alimentacao', 'rotinas', 'sintomas', 'cio'].some(liberada);

  return (
    <div className="pagina">
      <p>
        <Link className="botao-link botao-link--discreto" to="/pets"><Icone nome="arrow-left" tamanho={18} />Pets vinculados</Link>
      </p>
      {/* Tudo de quem é o pet numa faixa só: foto, nome, dados, tutor e vínculos lado a lado. */}
      <div className="pets__cabecalho">
        {perfil.fotoUrl ? (
          <img className="pets__foto" src={perfil.fotoUrl} alt={`Foto de ${perfil.nome}`} />
        ) : (
          <span className="pets__foto pets__foto--vazia" aria-hidden="true">
            {perfil.nome.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="pets__identidade">
          <h1>{perfil.nome}</h1>
          <p className="pets__resumo">
            <span>
              {perfil.especie} · {perfil.raca} · {perfil.sexo === 'FEMEA' ? 'Fêmea' : 'Macho'}
              {perfil.idade !== undefined ? ` · ${perfil.idade} ${perfil.idade === 1 ? 'ano' : 'anos'}` : ''}
            </span>
            {perfil.tutorNome && (
              <span className="pets__tutor">
                <Icone nome="account-outline" tamanho={16} />
                Tutor: <strong>{perfil.tutorNome}</strong>
              </span>
            )}
            <TurmaDoPet
              empresaId={empresaId}
              petId={petId}
              petNome={perfil.nome}
              turma={perfil.turma}
              podeEditar={usuario?.permissoes.includes('cliente:editar') ?? false}
            />
            {perfil.motivos.map((m) => (
              <span key={m} className="pets__etiqueta">
                {MOTIVO[m] ?? m}
              </span>
            ))}
          </p>
        </div>
      </div>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {graves.map((a) => (
        <div key={a.descricao} className="perfil__destaque" role="alert">
          <strong>Atenção: alergia grave</strong> · {a.descricao}
        </div>
      ))}
      {perfil.secoes.length === 0 && (
        <Alerta
          tipo="info"
          titulo="O tutor liberou só o perfil básico"
          mensagem="Peça ao tutor para compartilhar pelo app a saúde e, se quiser, o peso, a alimentação e as rotinas."
        />
      )}

      {(linha || diaADia || servicosDiaria.length > 0 || temPlanos) && (
        <Abas
          abas={[
            { chave: 'saude', rotulo: 'Saúde' },
            ...(diaADia ? [{ chave: 'dia' as const, rotulo: 'Dia a dia' }] : []),
            ...(linha ? [{ chave: 'linha' as const, rotulo: `Linha do tempo (${linha.length})` }] : []),
            ...(servicosDiaria.length > 0 || temPlanos
              ? [{ chave: 'pacotes' as const, rotulo: servicosDiaria.length > 0 ? 'Pacotes e planos' : 'Planos mensais' }]
              : []),
          ]}
          ativa={aba}
          aoMudar={setAba}
          rotulo="Partes do perfil do pet"
          id="perfil-pet"
        />
      )}
      {/* Saúde (vacinas, exames, medicamentos, alergias) e linha do tempo em abas, sem rolar a tela toda. */}
      {aba === 'dia' && diaADia && (
        <div id="perfil-pet-painel" role="tabpanel" aria-labelledby="perfil-pet-aba-dia">
          <DiaADiaDoPet perfil={perfil} aoAbrir={setHistorico} />
        </div>
      )}
      {aba === 'pacotes' && (
        <div id="perfil-pet-painel" role="tabpanel" aria-labelledby="perfil-pet-aba-pacotes">
          {servicosDiaria.length > 0 && <PacotesDoPet petId={petId} petNome={perfil?.nome ?? 'o pet'} servicos={servicosDiaria} />}
          <PlanosDoPet petId={petId} petNome={perfil?.nome ?? 'o pet'} />
        </div>
      )}
      {(aba === 'saude' || (!linha && aba !== 'pacotes' && aba !== 'dia')) && (
        <div id="perfil-pet-painel" role={linha || diaADia ? 'tabpanel' : undefined} aria-labelledby={linha || diaADia ? 'perfil-pet-aba-saude' : undefined}>
      <div className="perfil__grade">
        {liberada('vacinas') && (
          <CartaoComHistorico titulo={SECAO.vacinas} aoAbrir={() => setHistorico('vacinas')}>
            {podeEditar && (
              <Botao variante="secundaria" onClick={() => setRegistrando('vacina')}>
                <Icone nome="needle" tamanho={18} />
                Registrar vacina
              </Botao>
            )}
            {perfil.vacinas?.length ? (
              <ul className="perfil__lista">
                {perfil.vacinas.map((v, i) => {
                  // Mesma regra do app: a dose mais nova de cada vacina decide se está atrasada.
                  const hojeIso = new Date().toISOString().slice(0, 10);
                  const maisNova = !perfil.vacinas!.some(
                    (o) =>
                      o !== v &&
                      (o.nomeVacina ?? '').toLowerCase() === (v.nomeVacina ?? '').toLowerCase() &&
                      (o.dataAplicacao ?? '') > (v.dataAplicacao ?? ''),
                  );
                  const atrasada = maisNova && !!v.dataProximaDose && v.dataProximaDose < hojeIso;
                  return (
                    <li key={i}>
                      {v.nomeVacina} · {dataBr(v.dataAplicacao)}
                      {v.dataProximaDose && !atrasada ? ` · próxima ${dataBr(v.dataProximaDose)}` : ''}
                      {atrasada && <span className="perfil__atrasada"> · atrasada desde {dataBr(v.dataProximaDose)}</span>}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>Nenhuma vacina registrada.</p>
            )}
          </CartaoComHistorico>
        )}
        {liberada('exames') && (
          <CartaoComHistorico titulo={SECAO.exames} aoAbrir={() => setHistorico('exames')}>
            {podeEditar && (
              <Botao variante="secundaria" onClick={() => setRegistrando('exame')}>
                <Icone nome="file-document-outline" tamanho={18} />
                Registrar exame
              </Botao>
            )}
            {perfil.exames?.length ? (
              <ul className="perfil__lista">
                {perfil.exames.map((e, i) => (
                  <li key={e.id ?? i} className={podeEditar && e.id ? 'perfil__item-editavel' : undefined}>
                    <span>
                      {e.tipoExame} · {dataBr(e.dataRealizacao)}
                      {e.resultado ? ` · ${e.resultado}` : ''}
                    </span>
                    {podeEditar && e.id && (
                      <span className="perfil__acoes">
                        <Botao variante="texto" onClick={() => void abrirExame('alterar', e.id!)} aria-label={`Alterar o exame ${e.tipoExame}`}>
                          Alterar
                        </Botao>
                        <Botao variante="perigo-suave" onClick={() => void abrirExame('excluir', e.id!)} aria-label={`Excluir o exame ${e.tipoExame}`}>
                          Excluir
                        </Botao>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhum exame registrado.</p>
            )}
          </CartaoComHistorico>
        )}
        {liberada('medicamentos') && (
          <CartaoComHistorico titulo={SECAO.medicamentos} aoAbrir={() => setHistorico('medicamentos')}>
            {podeEditar && (
              <Botao variante="secundaria" onClick={() => setRegistrando('medicamento')}>
                <Icone nome="pill" tamanho={18} />
                Registrar medicamento
              </Botao>
            )}
            {perfil.medicamentos?.length ? (
              <ul className="perfil__lista">
                {perfil.medicamentos.map((m, i) => (
                  <li key={i}>
                    {m.medicamento} · {m.dosagem} · {m.status === 'ATIVO' ? 'em uso' : 'encerrado'}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhum medicamento registrado.</p>
            )}
          </CartaoComHistorico>
        )}
        {liberada('alergias') && (
          <CartaoComHistorico titulo={SECAO.alergias} aoAbrir={() => setHistorico('alergias')}>
            {podeEditar && (
              <Botao variante="secundaria" onClick={() => setRegistrando('alergia')}>
                <Icone nome="alert-outline" tamanho={18} />
                Registrar alergia
              </Botao>
            )}
            {perfil.alergias?.length ? (
              <ul className="perfil__lista">
                {perfil.alergias.map((a, i) => (
                  <li key={a.id ?? i} className={podeEditar && a.id ? 'perfil__item-editavel' : undefined}>
                    <span>
                      {a.descricao} ({GRAVIDADE[a.gravidade ?? ''] ?? a.gravidade})
                    </span>
                    {podeEditar && a.id && (
                      <span className="perfil__acoes">
                        {(['alterar', 'excluir'] as const).map((modo) => (
                          <Botao
                            key={modo}
                            variante={modo === 'excluir' ? 'perigo-suave' : 'texto'}
                            aria-label={`${modo === 'alterar' ? 'Alterar' : 'Excluir'} a alergia ${a.descricao}`}
                            onClick={() => {
                              setErroAlergia(null);
                              setAlergiaAberta({
                                modo,
                                id: a.id!,
                                tipo: (a.tipo ?? 'ALERGIA') as TipoAlergia,
                                descricao: a.descricao ?? '',
                                gravidade: (a.gravidade ?? 'LEVE') as Gravidade,
                              });
                            }}
                          >
                            {modo === 'alterar' ? 'Alterar' : 'Excluir'}
                          </Botao>
                        ))}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhuma alergia registrada.</p>
            )}
          </CartaoComHistorico>
        )}
      </div>
        </div>
      )}

      {linha && aba === 'linha' && (
        <div id="perfil-pet-painel" role="tabpanel" aria-labelledby="perfil-pet-aba-linha">
        <Cartao titulo="Linha do tempo" subtitulo="Do mais recente ao mais antigo.">
          {linha.length === 0 ? (
            <p>Nada registrado.</p>
          ) : (
            <>
              <div className="filtros perfil__filtros-linha">
                <Campo rotulo="Buscar na linha do tempo" value={buscaLinha} onChange={(e) => setBuscaLinha(e.target.value)} />
                <label className="admin__selecao">
                  De
                  <input type="date" value={deLinha} max={ateLinha || undefined} onChange={(e) => setDeLinha(e.target.value)} />
                </label>
                <label className="admin__selecao">
                  Até
                  <input type="date" value={ateLinha} min={deLinha || undefined} onChange={(e) => setAteLinha(e.target.value)} />
                </label>
                <div className="filtros__chips" role="group" aria-label="Filtrar por tipo">
                  {['', ...tiposNaLinha].map((t) => (
                    <button
                      key={t || 'todos'}
                      type="button"
                      className="filtros__chip"
                      aria-pressed={tipoLinha === t}
                      onClick={() => setTipoLinha(t)}
                    >
                      {t ? (TIPO_ITEM[t] ?? t) : 'Todos'}
                    </button>
                  ))}
                </div>
              </div>
              {linhaFiltrada.length === 0 && <p>Nada encontrado com esses filtros.</p>}
              <div className="logs__tabela">
                <table className="tabela-responsiva">
                  <thead>
                    <tr>
                      <th scope="col">Data</th>
                      <th scope="col">Tipo</th>
                      <th scope="col">Descrição</th>
                      <th scope="col">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginasLinha.itens.map((i, n) => (
                      <tr key={`${i.referenciaId}-${n}`}>
                        <td data-rotulo="Data">
                          <time dateTime={i.data}>{dataBr(i.data)}</time>
                        </td>
                        <td data-rotulo="Tipo">
                          <strong>{TIPO_ITEM[i.tipo ?? ''] ?? i.tipo}</strong>
                        </td>
                        <td data-rotulo="Descrição" className="perfil__descricao">
                          {/* Atendimento desta empresa: abre o registro do atendimento. */}
                          {i.agendamentoId ? (
                            <Link to={`/agenda/${i.agendamentoId}/atendimento`} state={{ voltar: `/pets/${petId}` }} className="perfil__link-atendimento">
                              {i.titulo}
                            </Link>
                          ) : (
                            i.titulo
                          )}
                          {i.detalhe && <span className="perfil__detalhe">{i.detalhe}</span>}
                        </td>
                        <td data-rotulo="Valor">
                          {i.valor !== undefined ? (
                            <span className="perfil__valor">
                              {reais(i.valor)}
                              <span data-situacao={(i.pago ?? 0) >= i.valor ? 'pago' : (i.pago ?? 0) > 0 ? 'parte' : 'aberto'}>
                                {(i.pago ?? 0) >= i.valor
                                  ? i.valor === 0
                                    ? 'sem custo'
                                    : 'pago'
                                  : (i.pago ?? 0) > 0
                                    ? `pago ${reais(i.pago!)}`
                                    : 'em aberto'}
                              </span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paginacao
                pagina={paginasLinha.pagina}
                total={paginasLinha.total}
                quantidade={paginasLinha.quantidade}
                aoMudar={paginasLinha.setPagina}
                rotulo="Páginas da linha do tempo"
              />
            </>
          )}
        </Cartao>
        </div>
      )}

      <HistoricoDoPet secao={historico} perfil={perfil} empresaId={empresaId} petId={petId} aoFechar={() => setHistorico(null)} />

      <Dialogo
        aberto={registrando === 'exame'}
        titulo="Registrar exame"
        aoFechar={() => setRegistrando(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setRegistrando(null)}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-registrar-exame">
              Registrar exame
            </Botao>
          </>
        }
      >
        <p>Precisa da edição clínica liberada pelo tutor.</p>
        {aviso?.tipo === 'erro' && <Alerta tipo="erro" titulo={aviso.titulo} mensagem={aviso.mensagem} />}
        <form id="form-registrar-exame" className="dialogo__campos" onSubmit={registrarExame} aria-label="Registrar exame">
                <Campo rotulo="Exame" value={exame.tipo} onChange={(e) => setExame({ ...exame, tipo: e.target.value })} required />
                <Campo
                  rotulo="Data"
                  type="date"
                  value={exame.data}
                  onChange={(e) => setExame({ ...exame, data: e.target.value })}
                  required
                />
                <Campo rotulo="Resultado" value={exame.resultado} onChange={(e) => setExame({ ...exame, resultado: e.target.value })} />
              </form>
      </Dialogo>

      <Dialogo
        aberto={registrando === 'vacina'}
        titulo="Registrar vacina"
        aoFechar={() => setRegistrando(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setRegistrando(null)}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-registrar-vacina" carregando={salvandoNovo}>
              Registrar vacina
            </Botao>
          </>
        }
      >
        <p>Precisa das vacinas e da edição clínica liberadas pelo tutor.</p>
        {aviso?.tipo === 'erro' && <Alerta tipo="erro" titulo={aviso.titulo} mensagem={aviso.mensagem} />}
        <form id="form-registrar-vacina" className="dialogo__campos" onSubmit={(e) => void registrarVacina(e)} aria-label="Registrar vacina">
          <Campo rotulo="Vacina" value={vacina.nomeVacina} onChange={(e) => setVacina({ ...vacina, nomeVacina: e.target.value })} required />
          <Campo
            rotulo="Aplicada em"
            type="date"
            value={vacina.dataAplicacao}
            onChange={(e) => setVacina({ ...vacina, dataAplicacao: e.target.value })}
            required
          />
          <Campo
            rotulo="Próxima dose (opcional)"
            type="date"
            value={vacina.dataProximaDose}
            onChange={(e) => setVacina({ ...vacina, dataProximaDose: e.target.value })}
            ajuda="O tutor recebe o lembrete na véspera."
          />
          <Campo
            rotulo="Quem aplicou"
            value={vacina.responsavelAplicacao}
            onChange={(e) => setVacina({ ...vacina, responsavelAplicacao: e.target.value })}
            required
          />
          <Campo rotulo="Lote (opcional)" value={vacina.lote} onChange={(e) => setVacina({ ...vacina, lote: e.target.value })} />
        </form>
      </Dialogo>

      <Dialogo
        aberto={registrando === 'medicamento'}
        titulo="Registrar medicamento"
        aoFechar={() => setRegistrando(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setRegistrando(null)}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-registrar-medicamento" carregando={salvandoNovo}>
              Registrar medicamento
            </Botao>
          </>
        }
      >
        <p>Precisa dos medicamentos e da edição clínica liberados pelo tutor. O tutor recebe os lembretes das doses.</p>
        {aviso?.tipo === 'erro' && <Alerta tipo="erro" titulo={aviso.titulo} mensagem={aviso.mensagem} />}
        <form
          id="form-registrar-medicamento"
          className="dialogo__campos"
          onSubmit={(e) => void registrarMedicamento(e)}
          aria-label="Registrar medicamento"
        >
          <Campo
            rotulo="Medicamento"
            value={medicamento.medicamento}
            onChange={(e) => setMedicamento({ ...medicamento, medicamento: e.target.value })}
            required
          />
          <Campo
            rotulo="Dose"
            value={medicamento.dosagem}
            onChange={(e) => setMedicamento({ ...medicamento, dosagem: e.target.value })}
            placeholder="Ex.: 1 comprimido"
            required
          />
          <label className="admin__selecao">
            Via
            <select value={medicamento.viaAdministracao} onChange={(e) => setMedicamento({ ...medicamento, viaAdministracao: e.target.value })}>
              {VIAS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <Campo
            rotulo="De quantas em quantas horas"
            type="number"
            min={1}
            max={168}
            value={medicamento.intervaloHoras}
            onChange={(e) => setMedicamento({ ...medicamento, intervaloHoras: e.target.value })}
            required
          />
          <Campo
            rotulo="Começa em"
            type="date"
            value={medicamento.dataInicio}
            onChange={(e) => setMedicamento({ ...medicamento, dataInicio: e.target.value })}
            required
          />
          <Campo
            rotulo="Hora da primeira dose"
            type="time"
            value={medicamento.horaPrimeiraDose}
            onChange={(e) => setMedicamento({ ...medicamento, horaPrimeiraDose: e.target.value })}
            required
          />
          <Campo
            rotulo="Termina em (opcional)"
            type="date"
            value={medicamento.dataFim}
            onChange={(e) => setMedicamento({ ...medicamento, dataFim: e.target.value })}
            ajuda="Sem data, fica em uso até alguém encerrar."
          />
        </form>
      </Dialogo>

      <Dialogo
        aberto={registrando === 'alergia'}
        titulo="Registrar alergia"
        aoFechar={() => setRegistrando(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setRegistrando(null)}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-registrar-alergia">
              Registrar alergia
            </Botao>
          </>
        }
      >
        <p>Precisa da edição clínica liberada pelo tutor.</p>
        {aviso?.tipo === 'erro' && <Alerta tipo="erro" titulo={aviso.titulo} mensagem={aviso.mensagem} />}
        <form id="form-registrar-alergia" className="dialogo__campos" onSubmit={registrarAlergia} aria-label="Registrar alergia">
                <label className="admin__selecao">
                  Tipo
                  <select value={alergia.tipo} onChange={(e) => setAlergia({ ...alergia, tipo: e.target.value as TipoAlergia })}>
                    <option value="ALERGIA">Alergia</option>
                    <option value="RESTRICAO_ALIMENTAR">Restrição alimentar</option>
                    <option value="RESTRICAO_MEDICAMENTOSA">Restrição a medicamento</option>
                    <option value="OUTRA">Outra</option>
                  </select>
                </label>
                <Campo
                  rotulo="Descrição"
                  value={alergia.descricao}
                  onChange={(e) => setAlergia({ ...alergia, descricao: e.target.value })}
                  required
                />
                <label className="admin__selecao">
                  Gravidade
                  <select
                    value={alergia.gravidade}
                    onChange={(e) => setAlergia({ ...alergia, gravidade: e.target.value as Gravidade })}
                  >
                    <option value="LEVE">Leve</option>
                    <option value="MODERADA">Moderada</option>
                    <option value="GRAVE">Grave</option>
                  </select>
                </label>
              </form>
      </Dialogo>

      <Dialogo
        aberto={exameAberto?.modo === 'alterar'}
        titulo="Alterar exame"
        aoFechar={() => setExameAberto(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setExameAberto(null)}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-exame" carregando={salvandoExame}>
              Salvar
            </Botao>
          </>
        }
      >
        {erroExame && <Alerta tipo="erro" titulo="Exame não alterado" mensagem={erroExame} />}
        {exameAberto && (
          <form id="form-exame" className="dialogo__campos" onSubmit={(e) => void salvarExame(e)} aria-label="Alterar exame">
            <Campo
              rotulo="Exame"
              value={exameAberto.exame.tipoExame}
              onChange={(e) => setExameAberto({ ...exameAberto, exame: { ...exameAberto.exame, tipoExame: e.target.value } })}
              required
            />
            <Campo
              rotulo="Data"
              type="date"
              value={exameAberto.exame.dataRealizacao}
              onChange={(e) => setExameAberto({ ...exameAberto, exame: { ...exameAberto.exame, dataRealizacao: e.target.value } })}
              required
            />
            <Campo
              rotulo="Laboratório"
              value={exameAberto.exame.laboratorio ?? ''}
              onChange={(e) => setExameAberto({ ...exameAberto, exame: { ...exameAberto.exame, laboratorio: e.target.value } })}
            />
            <Campo
              rotulo="Resultado"
              value={exameAberto.exame.resultado ?? ''}
              onChange={(e) => setExameAberto({ ...exameAberto, exame: { ...exameAberto.exame, resultado: e.target.value } })}
            />
          </form>
        )}
      </Dialogo>

      <Dialogo
        aberto={exameAberto?.modo === 'excluir'}
        titulo={`Excluir o exame ${exameAberto?.exame.tipoExame ?? ''}?`}
        aoFechar={() => setExameAberto(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setExameAberto(null)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" carregando={salvandoExame} onClick={() => void excluirExame()}>
              Excluir
            </Botao>
          </>
        }
      >
        {erroExame && <Alerta tipo="erro" titulo="Exame não excluído" mensagem={erroExame} />}
        <p>O exame sai do histórico do pet. O laudo, se houver, continua nos documentos.</p>
      </Dialogo>

      <Dialogo
        aberto={alergiaAberta?.modo === 'alterar'}
        titulo="Alterar alergia"
        aoFechar={() => setAlergiaAberta(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setAlergiaAberta(null)}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-alergia" carregando={salvandoExame}>
              Salvar
            </Botao>
          </>
        }
      >
        {erroAlergia && <Alerta tipo="erro" titulo="Alergia não alterada" mensagem={erroAlergia} />}
        {alergiaAberta && (
          <form id="form-alergia" className="dialogo__campos" onSubmit={(e) => void salvarAlergia(e)} aria-label="Alterar alergia">
            <label className="admin__selecao">
              Tipo
              <select
                value={alergiaAberta.tipo}
                onChange={(e) => setAlergiaAberta({ ...alergiaAberta, tipo: e.target.value as TipoAlergia })}
              >
                <option value="ALERGIA">Alergia</option>
                <option value="RESTRICAO_ALIMENTAR">Restrição alimentar</option>
                <option value="RESTRICAO_MEDICAMENTOSA">Restrição a medicamento</option>
                <option value="OUTRA">Outra</option>
              </select>
            </label>
            <Campo
              rotulo="Descrição"
              value={alergiaAberta.descricao}
              onChange={(e) => setAlergiaAberta({ ...alergiaAberta, descricao: e.target.value })}
              required
            />
            <label className="admin__selecao">
              Gravidade
              <select
                value={alergiaAberta.gravidade}
                onChange={(e) => setAlergiaAberta({ ...alergiaAberta, gravidade: e.target.value as Gravidade })}
              >
                <option value="LEVE">Leve</option>
                <option value="MODERADA">Moderada</option>
                <option value="GRAVE">Grave</option>
              </select>
            </label>
          </form>
        )}
      </Dialogo>

      <Dialogo
        aberto={alergiaAberta?.modo === 'excluir'}
        titulo={`Excluir a alergia ${alergiaAberta?.descricao ?? ''}?`}
        aoFechar={() => setAlergiaAberta(null)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setAlergiaAberta(null)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" carregando={salvandoExame} onClick={() => void excluirAlergia()}>
              Excluir
            </Botao>
          </>
        }
      >
        {erroAlergia && <Alerta tipo="erro" titulo="Alergia não excluída" mensagem={erroAlergia} />}
        <p>O alerta some do perfil do pet para todos que o veem, inclusive no app do tutor.</p>
      </Dialogo>
    </div>
  );
}
