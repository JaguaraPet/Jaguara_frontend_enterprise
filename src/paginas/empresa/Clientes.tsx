import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { enviarArquivo } from '../../api/arquivos';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao } from '../../componentes';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { mensagemDoErro } from '../admin/erros';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/admin.css';
import '../admin/logs.css';
import './clientes.css';
import { ImportarClientes } from './ImportarClientes';

type Cliente = components['schemas']['Cliente'];
type Especie = components['schemas']['Especie'];
type Meio = 'LINK_DIGITAL' | 'ASSINATURA_PRESENCIAL';
type Aviso = { tipo: 'sucesso' | 'erro' | 'alerta'; titulo: string; mensagem?: string };

const CONSENTIMENTO: Record<string, string> = {
  PENDENTE: 'Aguardando o aceite',
  VIGENTE: 'Consentimento vigente',
  REVOGADO: 'Revogado',
};

const VAZIO = { nome: '', cpf: '', telefone: '', email: '', observacoes: '' };

/** Clientes da empresa com o consentimento do termo (UC-21, RN41, ADR-010). */
export function Clientes() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeEditar = usuario?.permissoes.includes('cliente:editar') ?? false;
  const [busca, setBusca] = useState('');
  const [lista, setLista] = useState<Cliente[] | null>(null);
  const [especies, setEspecies] = useState<Especie[]>([]);
  const [form, setForm] = useState(VAZIO);
  const [meio, setMeio] = useState<Meio>('LINK_DIGITAL');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [petDe, setPetDe] = useState<Cliente | null>(null);
  const [pet, setPet] = useState({ nome: '', racaId: '', sexo: 'MACHO' as 'MACHO' | 'FEMEA', castrado: false });
  const [revogando, setRevogando] = useState<Cliente | null>(null);
  const [versao, setVersao] = useState(0);
  const [novo, setNovo] = useState(false);
  const [termo, setTermo] = useState<File | null>(null);
  const [importando, setImportando] = useState(false);
  const avisoDeOutraTela = (useLocation().state as { aviso?: string } | null)?.aviso;

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void Promise.all([
      api.GET('/empresas/{empresaId}/clientes', { params: { path: { empresaId } } }),
      api.GET('/especies'),
    ]).then(([c, e]) => {
      if (!ativo) return;
      setLista(c.data ?? []);
      setEspecies(e.data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, versao]);

  async function cadastrar(evento: FormEvent) {
    evento.preventDefault();
    if (meio === 'ASSINATURA_PRESENCIAL' && !termo) {
      setAviso({ tipo: 'erro', titulo: 'Anexe o termo assinado', mensagem: 'Escolha o PDF ou a foto do termo que o cliente assinou.' });
      return;
    }
    setSalvando(true);
    const { data, error } = await api.POST('/empresas/{empresaId}/clientes', {
      params: { path: { empresaId } },
      body: {
        nome: form.nome,
        meioConsentimento: meio,
        ...(form.cpf ? { cpf: form.cpf } : {}),
        ...(form.telefone ? { telefone: form.telefone } : {}),
        ...(form.email ? { email: form.email } : {}),
        ...(form.observacoes ? { observacoes: form.observacoes } : {}),
        ...(meio === 'ASSINATURA_PRESENCIAL' && termo
          ? { evidenciaArquivo: { nomeArquivo: termo.name, tamanhoBytes: Math.max(1, termo.size) } }
          : {}),
      },
    });
    if (!error && data?.urlEnvioTermo && termo && !(await enviarArquivo(data.urlEnvioTermo, termo))) {
      setSalvando(false);
      setAviso({
        tipo: 'alerta',
        titulo: `${data.nome} cadastrado, mas o termo não foi enviado`,
        mensagem: 'Use "Anexar termo" na lista para enviar a cópia de novo.',
      });
      setNovo(false);
      setForm(VAZIO);
      setTermo(null);
      setVersao((v) => v + 1);
      return;
    }
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Cliente não cadastrado', mensagem: mensagemDoErro(error) });
      return;
    }
    setNovo(false);
    setTermo(null);
    setAviso(
      data?.consentimento === 'VIGENTE'
        ? { tipo: 'sucesso', titulo: `${data.nome} cadastrado`, mensagem: 'O consentimento está vigente.' }
        : {
            tipo: 'alerta',
            titulo: 'Pré-cadastro aguardando o aceite',
            mensagem:
              'Enviamos o link do termo ao contato do cliente. Até ele concordar, o cadastro guarda só nome e contato e é excluído em 7 dias.',
          },
    );
    setForm(VAZIO);
    setVersao((v) => v + 1);
  }

  async function cadastrarPet(evento: FormEvent) {
    evento.preventDefault();
    if (!petDe?.id) return;
    const { error } = await api.POST('/empresas/{empresaId}/clientes/{clienteId}/pets', {
      params: { path: { empresaId, clienteId: petDe.id } },
      body: { nome: pet.nome, racaId: pet.racaId, sexo: pet.sexo, castrado: pet.castrado },
    });
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Pet não cadastrado', mensagem: mensagemDoErro(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `${pet.nome} cadastrado para ${petDe.nome}` });
    setPetDe(null);
    setPet({ nome: '', racaId: '', sexo: 'MACHO', castrado: false });
  }

  async function verTermo(c: Cliente) {
    const { data, error } = await api.GET('/empresas/{empresaId}/clientes/{clienteId}/consentimento/termo', {
      params: { path: { empresaId, clienteId: c.id! } },
    });
    if (error || !data) {
      setAviso({ tipo: 'erro', titulo: 'Não foi possível abrir o termo', mensagem: mensagemDoErro(error) });
      return;
    }
    window.open(data.url, '_blank', 'noopener');
  }

  async function anexarTermo(c: Cliente, arquivo: File) {
    const { data, error } = await api.POST('/empresas/{empresaId}/clientes/{clienteId}/consentimento/termo', {
      params: { path: { empresaId, clienteId: c.id! } },
      body: { nomeArquivo: arquivo.name, tamanhoBytes: Math.max(1, arquivo.size) },
    });
    if (error || !data) {
      setAviso({ tipo: 'erro', titulo: 'Termo não anexado', mensagem: mensagemDoErro(error) });
      return;
    }
    const ok = await enviarArquivo(data.urlEnvio, arquivo);
    setAviso(
      ok
        ? { tipo: 'sucesso', titulo: `Termo de ${c.nome} anexado` }
        : { tipo: 'erro', titulo: 'Termo não enviado', mensagem: 'Confira a conexão e tente de novo.' },
    );
    setVersao((v) => v + 1);
  }

  async function revogar() {
    if (!revogando?.id) return;
    const { error } = await api.POST('/empresas/{empresaId}/clientes/{clienteId}/consentimento/revogacao', {
      params: { path: { empresaId, clienteId: revogando.id } },
    });
    setAviso(
      error
        ? { tipo: 'erro', titulo: 'Revogação não registrada', mensagem: mensagemDoErro(error) }
        : { tipo: 'sucesso', titulo: 'Revogação registrada', mensagem: 'O cliente foi inativado e os dados anonimizados.' },
    );
    setRevogando(null);
    setVersao((v) => v + 1);
  }

  const procurado = busca.trim().toLowerCase();
  const filtrados = (lista ?? []).filter(
    (c) => !procurado || [c.nome, c.codigo, c.email, c.telefone].some((v) => v?.toLowerCase().includes(procurado)),
  );
  const paginas = usePaginacao(filtrados, 25);

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <div>
          <h1>Clientes</h1>
          <p className="pagina__descricao">Tutores atendidos pela empresa, com e sem o app.</p>
        </div>
        {podeEditar && !novo && (
          <div className="clientes__acoes">
            <Botao variante="secundaria" onClick={() => setImportando((v) => !v)}>
              {importando ? 'Fechar importação' : 'Importar planilha'}
            </Botao>
            <Botao onClick={() => setNovo(true)}>+ Novo cliente</Botao>
          </div>
        )}
      </div>
      {aviso ? (
        <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />
      ) : (
        avisoDeOutraTela && <Alerta tipo="sucesso" titulo={avisoDeOutraTela} />
      )}
      {importando && podeEditar && <ImportarClientes empresaId={empresaId} aoTerminar={() => setVersao((v) => v + 1)} />}
      {revogando && (
        <>
          <Alerta
            tipo="alerta"
            titulo={`Registrar a revogação de ${revogando.nome}?`}
            mensagem="Use só quando o cliente pedir. Ele é inativado e os dados são anonimizados, exceto o que a lei exige guardar."
          />
          <div className="admin__acoes">
            <Botao onClick={() => void revogar()}>Confirmar revogação</Botao>
            <Botao variante="texto" onClick={() => setRevogando(null)}>
              Cancelar
            </Botao>
          </div>
        </>
      )}

      {podeEditar && novo && (
        <Cartao titulo="Novo cliente" subtitulo="O cliente precisa consentir com o termo da empresa.">
          <form className="admin__formulario" onSubmit={cadastrar} aria-label="Novo cliente">
            <Campo rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
            <Campo rotulo="E-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Campo rotulo="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
            <Campo rotulo="CPF (opcional)" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
            <fieldset className="admin__eventos">
              <legend>Consentimento</legend>
              <label>
                <input type="radio" name="meio" checked={meio === 'LINK_DIGITAL'} onChange={() => setMeio('LINK_DIGITAL')} />
                Enviar o link do termo ao cliente
              </label>
              <label>
                <input
                  type="radio"
                  name="meio"
                  checked={meio === 'ASSINATURA_PRESENCIAL'}
                  onChange={() => setMeio('ASSINATURA_PRESENCIAL')}
                />
                O cliente assinou o termo no balcão
              </label>
            </fieldset>
            {meio === 'ASSINATURA_PRESENCIAL' && (
              <label className="admin__selecao">
                Termo assinado (PDF ou foto, até 10 MB)
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={(e) => setTermo(e.target.files?.[0] ?? null)}
                />
              </label>
            )}
            <Botao type="submit" carregando={salvando}>
              Cadastrar cliente
            </Botao>
          </form>
        </Cartao>
      )}

      {petDe && (
        <Cartao titulo={`Novo pet de ${petDe.nome}`} subtitulo="O pet passa para o tutor quando ele criar a conta.">
          <form className="admin__formulario" onSubmit={cadastrarPet} aria-label="Novo pet do cliente">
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
            <div className="admin__acoes">
              <Botao type="submit">Cadastrar pet</Botao>
              <Botao variante="texto" onClick={() => setPetDe(null)}>
                Cancelar
              </Botao>
            </div>
          </form>
        </Cartao>
      )}

      {lista !== null && lista.length > 0 && (
        <div className="filtros">
          <Campo rotulo="Buscar por nome, código, e-mail ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
      )}
      {lista === null ? (
        <p role="status">Carregando…</p>
      ) : lista.length === 0 ? (
        <Alerta tipo="info" titulo="Nenhum cliente cadastrado" />
      ) : (
        <>
        <div className="logs__tabela preenche preenche--rola" role="region" aria-label="Clientes" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Nome</th>
                <th scope="col">Contato</th>
                <th scope="col">Conta no app</th>
                <th scope="col">Consentimento</th>
                {podeEditar && <th scope="col">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {paginas.itens.map((c) => (
                <tr key={c.id}>
                  <td>{c.codigo}</td>
                  <td>{c.nome}</td>
                  <td>{[c.email, c.telefone].filter(Boolean).join(' · ') || '-'}</td>
                  <td>{c.possuiConta ? 'Sim' : 'Não'}</td>
                  <td>
                    {CONSENTIMENTO[c.consentimento ?? ''] ?? c.consentimento}
                    {c.consentimento === 'PENDENTE' && c.linkTermo && (
                      <>
                        {' '}
                        <a href={c.linkTermo} target="_blank" rel="noreferrer">
                          link do termo
                        </a>
                      </>
                    )}
                  </td>
                  {podeEditar && (
                    <td className="admin__acoes">
                      {c.ativo && (
                        <Link className="botao botao--texto" to={`/clientes/${c.id}`} aria-label={`Alterar dados de ${c.nome}`}>
                          Alterar
                        </Link>
                      )}
                      {c.ativo && !c.possuiConta && (
                        <Botao
                          variante="secundaria"
                          disabled={c.consentimento !== 'VIGENTE'}
                          title={c.consentimento !== 'VIGENTE' ? 'Só depois do consentimento' : undefined}
                          aria-label={`Cadastrar pet de ${c.nome}`}
                          onClick={() => setPetDe(c)}
                        >
                          Cadastrar pet
                        </Botao>
                      )}
                      {c.possuiTermoAnexado ? (
                        <Botao variante="texto" aria-label={`Ver o termo assinado de ${c.nome}`} onClick={() => void verTermo(c)}>
                          Ver termo
                        </Botao>
                      ) : (
                        c.ativo &&
                        c.consentimento === 'VIGENTE' &&
                        !c.possuiConta && (
                          <label className="botao botao--texto clientes__anexar">
                            Anexar termo
                            <input
                              type="file"
                              accept="application/pdf,image/*"
                              aria-label={`Anexar o termo assinado de ${c.nome}`}
                              onChange={(e) => {
                                const arquivo = e.target.files?.[0];
                                if (arquivo) void anexarTermo(c, arquivo);
                              }}
                            />
                          </label>
                        )
                      )}
                      {c.ativo && c.consentimento === 'VIGENTE' && (
                        <Botao variante="texto" aria-label={`Registrar revogação de ${c.nome}`} onClick={() => setRevogando(c)}>
                          Revogação
                        </Botao>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginacao
          pagina={paginas.pagina}
          total={paginas.total}
          quantidade={paginas.quantidade}
          aoMudar={paginas.setPagina}
          rotulo="Páginas de clientes"
        />
        </>
      )}
    </div>
  );
}
