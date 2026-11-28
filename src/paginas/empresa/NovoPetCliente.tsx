import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Botao, Campo, Cartao } from '../../componentes';
import { IndicadorEtapas, NavegacaoEtapas } from '../../componentes/Etapas';
import { mensagemDoErro } from '../admin/erros';

type Cliente = components['schemas']['Cliente'];
type Especie = components['schemas']['Especie'];
type Meio = 'ASSINATURA_PRESENCIAL' | 'LINK_DIGITAL';

interface Props {
  empresaId: string;
  aoCadastrar: (mensagem: string) => void;
  aoErro: (mensagem: string) => void;
  aoCancelar: () => void;
}

/** Envia o termo assinado direto ao armazenamento pela URL assinada. */
async function enviarArquivo(url: string, arquivo: File): Promise<boolean> {
  try {
    const r = await fetch(url, { method: 'PUT', body: arquivo, headers: { 'Content-Type': arquivo.type || 'application/octet-stream' } });
    return r.ok;
  } catch {
    return false;
  }
}

const PET_VAZIO = { nome: '', racaId: '', sexo: 'MACHO' as 'MACHO' | 'FEMEA', castrado: false };
const TUTOR_VAZIO = { nome: '', telefone: '', email: '', cpf: '' };

/**
 * Cadastro de pet pela tela de Pets, para clientes que não usam o app (UC-21). O tutor pode já ser
 * cliente ou ser novo. Pela LGPD, o pet só entra depois do consentimento: com o termo assinado no
 * balcão, tudo sai na hora; com o link enviado, o tutor fica aguardando o aceite e o pet é
 * cadastrado depois.
 */
export function NovoPetCliente({ empresaId, aoCadastrar, aoErro, aoCancelar }: Props) {
  const [modo, setModo] = useState<'existente' | 'novo'>('existente');
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [especies, setEspecies] = useState<Especie[]>([]);
  const [clienteId, setClienteId] = useState('');
  const [tutor, setTutor] = useState(TUTOR_VAZIO);
  const [meio, setMeio] = useState<Meio>('ASSINATURA_PRESENCIAL');
  const [termo, setTermo] = useState<File | null>(null);
  const [pet, setPet] = useState(PET_VAZIO);
  const [etapa, setEtapa] = useState(0);
  const [problema, setProblema] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    void Promise.all([
      api.GET('/empresas/{empresaId}/clientes', { params: { path: { empresaId } } }),
      api.GET('/especies'),
    ]).then(([c, e]) => {
      if (!ativo) return;
      // Todos os clientes ativos, em ordem de nome. Quem usa o app recebe o pet na própria conta.
      setClientes(
        (c.data ?? [])
          .filter((x) => x.ativo !== false)
          .sort((a, b) => (a.nome ?? '').localeCompare(b.nome ?? '', 'pt-BR')),
      );
      setEspecies(e.data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId]);

  const escolhido = clientes.find((c) => c.id === clienteId);
  const etapasNovo = meio === 'ASSINATURA_PRESENCIAL' ? ['Tutor', 'Consentimento', 'Pet'] : ['Tutor', 'Consentimento'];

  async function criarPet(cliente: { id: string; nome: string }) {
    const { error } = await api.POST('/empresas/{empresaId}/clientes/{clienteId}/pets', {
      params: { path: { empresaId, clienteId: cliente.id } },
      body: { nome: pet.nome, racaId: pet.racaId, sexo: pet.sexo, castrado: pet.castrado },
    });
    if (error) {
      aoErro(mensagemDoErro(error));
      return false;
    }
    return true;
  }

  async function cadastrarComExistente(evento: FormEvent) {
    evento.preventDefault();
    const cliente = clientes.find((c) => c.id === clienteId);
    if (!cliente?.id) return;
    setSalvando(true);
    const ok = await criarPet({ id: cliente.id, nome: cliente.nome ?? '' });
    setSalvando(false);
    if (ok) aoCadastrar(`${pet.nome} cadastrado para ${cliente.nome}`);
  }

  function continuar() {
    setProblema(null);
    if (etapa === 0 && tutor.nome.trim().length < 2) return setProblema('Escreva o nome do tutor.');
    if (etapa === 0 && !tutor.telefone.trim() && !tutor.email.trim()) {
      return setProblema('Informe o telefone ou o e-mail, para o tutor receber o termo e os avisos.');
    }
    if (etapa === 1 && meio === 'ASSINATURA_PRESENCIAL' && !termo) {
      return setProblema('Anexe o termo que o tutor assinou (PDF ou foto).');
    }
    setEtapa(etapa + 1);
  }

  async function cadastrarComNovo(evento: FormEvent) {
    evento.preventDefault();
    setProblema(null);
    setSalvando(true);
    const { data, error } = await api.POST('/empresas/{empresaId}/clientes', {
      params: { path: { empresaId } },
      body: {
        nome: tutor.nome.trim(),
        meioConsentimento: meio,
        ...(tutor.cpf ? { cpf: tutor.cpf } : {}),
        ...(tutor.telefone ? { telefone: tutor.telefone } : {}),
        ...(tutor.email ? { email: tutor.email } : {}),
        ...(meio === 'ASSINATURA_PRESENCIAL' && termo
          ? { evidenciaArquivo: { nomeArquivo: termo.name, tamanhoBytes: Math.max(1, termo.size) } }
          : {}),
      },
    });
    if (error || !data?.id) {
      setSalvando(false);
      aoErro(mensagemDoErro(error));
      return;
    }
    if (data.urlEnvioTermo && termo) await enviarArquivo(data.urlEnvioTermo, termo);
    if (meio === 'LINK_DIGITAL') {
      setSalvando(false);
      aoCadastrar(`${data.nome} cadastrado. Enviamos o link do termo; o pet pode ser cadastrado quando ele aceitar.`);
      return;
    }
    const ok = await criarPet({ id: data.id, nome: data.nome ?? tutor.nome });
    setSalvando(false);
    if (ok) aoCadastrar(`${data.nome} e ${pet.nome} cadastrados`);
  }

  const camposDoPet = (
    <>
      <Campo rotulo="Nome do pet" value={pet.nome} onChange={(e) => setPet({ ...pet, nome: e.target.value })} required />
      <label className="admin__selecao">
        Raça
        <select value={pet.racaId} onChange={(e) => setPet({ ...pet, racaId: e.target.value })} required>
          <option value="">Escolha</option>
          {especies.map((esp) => (
            <optgroup key={esp.id} label={esp.nome}>
              {(esp.racas ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="admin__selecao">
        Sexo
        <select value={pet.sexo} onChange={(e) => setPet({ ...pet, sexo: e.target.value as 'MACHO' | 'FEMEA' })}>
          <option value="MACHO">Macho</option>
          <option value="FEMEA">Fêmea</option>
        </select>
      </label>
      <label>
        <input type="checkbox" checked={pet.castrado} onChange={(e) => setPet({ ...pet, castrado: e.target.checked })} /> Castrado
      </label>
    </>
  );

  return (
    <Cartao titulo="Tutor e pet" subtitulo="Escolha um cliente da empresa ou cadastre um tutor novo. Quem usa o app recebe o pet na própria conta, com um aviso; sem app, o pet passa para o tutor quando ele criar a conta.">
      <div className="filtros__chips" role="group" aria-label="O tutor já é cliente?">
        <button
          type="button"
          aria-pressed={modo === 'existente'}
          className="filtros__chip"
          onClick={() => setModo('existente')}
        >
          Tutor já cadastrado
        </button>
        <button
          type="button"
          aria-pressed={modo === 'novo'}
          className="filtros__chip"
          onClick={() => {
            setModo('novo');
            setEtapa(0);
          }}
        >
          Novo tutor
        </button>
      </div>

      {modo === 'existente' ? (
        <form className="admin__formulario" onSubmit={(e) => void cadastrarComExistente(e)} aria-label="Pet de tutor já cadastrado">
          {clientes.length === 0 ? (
            <p className="pagina__descricao">Nenhum cliente cadastrado ainda. Use "Novo tutor".</p>
          ) : (
            <label className="admin__selecao">
              Tutor
              <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} required>
                <option value="">Escolha o tutor</option>
                {clientes.map((c) => {
                  // Sem conta, o pet só entra depois do termo aceito (LGPD).
                  const semTermo = !c.possuiConta && c.consentimento !== 'VIGENTE';
                  return (
                    <option key={c.id} value={c.id} disabled={semTermo}>
                      {c.nome}
                      {c.possuiConta ? ' · usa o app' : semTermo ? ' · aguardando o termo' : ''}
                    </option>
                  );
                })}
              </select>
            </label>
          )}
          {escolhido?.possuiConta && (
            <p className="pagina__descricao">
              {escolhido.nome} usa o app: o pet entra na conta dele, que recebe um aviso e pode completar os dados.
            </p>
          )}
          {camposDoPet}
          <div className="admin__acoes">
            <Botao type="submit" carregando={salvando} disabled={clientes.length === 0}>
              Cadastrar pet
            </Botao>
            <Botao variante="texto" onClick={aoCancelar}>
              Cancelar
            </Botao>
          </div>
        </form>
      ) : (
        <form className="admin__formulario" onSubmit={(e) => void cadastrarComNovo(e)} aria-label="Pet de novo tutor">
          <IndicadorEtapas etapas={etapasNovo} atual={etapa} rotulo="Etapas do cadastro" />
          {problema && (
            <p className="campo__erro" role="alert">
              {problema}
            </p>
          )}
          {etapa === 0 && (
            <div className="etapas__conteudo">
              <Campo rotulo="Nome do tutor" value={tutor.nome} onChange={(e) => setTutor({ ...tutor, nome: e.target.value })} />
              <Campo rotulo="Telefone" value={tutor.telefone} onChange={(e) => setTutor({ ...tutor, telefone: e.target.value })} />
              <Campo rotulo="E-mail" type="email" value={tutor.email} onChange={(e) => setTutor({ ...tutor, email: e.target.value })} />
              <Campo rotulo="CPF (opcional)" value={tutor.cpf} onChange={(e) => setTutor({ ...tutor, cpf: e.target.value })} />
            </div>
          )}
          {etapa === 1 && (
            <div className="etapas__conteudo">
              <fieldset className="admin__eventos">
                <legend>Consentimento (LGPD)</legend>
                <label>
                  <input type="radio" name="meio-pet" checked={meio === 'ASSINATURA_PRESENCIAL'} onChange={() => setMeio('ASSINATURA_PRESENCIAL')} />
                  O tutor assinou o termo no balcão: o pet já entra agora
                </label>
                <label>
                  <input type="radio" name="meio-pet" checked={meio === 'LINK_DIGITAL'} onChange={() => setMeio('LINK_DIGITAL')} />
                  Enviar o link do termo: o pet é cadastrado depois que ele aceitar
                </label>
              </fieldset>
              {meio === 'ASSINATURA_PRESENCIAL' && (
                <label className="admin__selecao">
                  Termo assinado (PDF ou foto, até 10 MB)
                  <input type="file" accept="application/pdf,image/*" onChange={(e) => setTermo(e.target.files?.[0] ?? null)} />
                </label>
              )}
            </div>
          )}
          {etapa === 2 && <div className="etapas__conteudo">{camposDoPet}</div>}
          <NavegacaoEtapas
            atual={etapa}
            total={etapasNovo.length}
            aoVoltar={() => setEtapa(etapa - 1)}
            aoContinuar={continuar}
            final={
              <Botao type="submit" carregando={salvando}>
                {meio === 'LINK_DIGITAL' ? 'Cadastrar tutor e enviar o link' : 'Cadastrar tutor e pet'}
              </Botao>
            }
          />
          <Botao variante="texto" onClick={aoCancelar}>
            Cancelar
          </Botao>
        </form>
      )}
    </Cartao>
  );
}
