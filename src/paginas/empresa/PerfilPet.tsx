import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Dialogo } from '../../componentes';
import { mensagemDoErro } from '../admin/erros';
import { useUsuario } from '../../sessao/useUsuario';
import { MOTIVO, SECAO, TIPO_ITEM, dataBr } from './pets';
import '../admin/admin.css';
import './pets.css';
import { Icone } from '../../componentes/Icone';

type Perfil = components['schemas']['PerfilPetEmpresa'];
type Item = components['schemas']['ItemLinhaDoTempo'];
type Exame = components['schemas']['Exame'];
type Gravidade = 'LEVE' | 'MODERADA' | 'GRAVE';
type TipoAlergia = 'ALERGIA' | 'RESTRICAO_ALIMENTAR' | 'RESTRICAO_MEDICAMENTOSA' | 'OUTRA';
type Aviso = { tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string };

const GRAVIDADE: Record<string, string> = { LEVE: 'leve', MODERADA: 'moderada', GRAVE: 'grave' };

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
  const [registrando, setRegistrando] = useState<'exame' | 'alergia' | null>(null);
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

  return (
    <div className="pagina">
      <p>
        <Link className="botao-link botao-link--discreto" to="/pets"><Icone nome="arrow-left" tamanho={18} />Pets vinculados</Link>
      </p>
      <div className="pets__cabecalho">
        {perfil.fotoUrl ? (
          <img className="pets__foto" src={perfil.fotoUrl} alt={`Foto de ${perfil.nome}`} />
        ) : (
          <span className="pets__foto pets__foto--vazia" aria-hidden="true">
            {perfil.nome.charAt(0).toUpperCase()}
          </span>
        )}
        <h1>{perfil.nome}</h1>
      </div>
      <p>
        {perfil.especie} · {perfil.raca} · {perfil.sexo === 'FEMEA' ? 'Fêmea' : 'Macho'}
        {perfil.idade !== undefined ? ` · ${perfil.idade} ${perfil.idade === 1 ? 'ano' : 'anos'}` : ''}
      </p>
      <p className="pets__etiquetas">
        {perfil.motivos.map((m) => (
          <span key={m} className="pets__etiqueta">
            {MOTIVO[m] ?? m}
          </span>
        ))}
      </p>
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
          mensagem="Peça ao tutor para compartilhar as seções de saúde pelo app."
        />
      )}

      <div className="perfil__grade">
        {liberada('vacinas') && (
          <Cartao titulo={SECAO.vacinas}>
            {perfil.vacinas?.length ? (
              <ul className="perfil__lista">
                {perfil.vacinas.map((v, i) => (
                  <li key={i}>
                    {v.nomeVacina} · {dataBr(v.dataAplicacao)}
                    {v.dataProximaDose ? ` · próxima ${dataBr(v.dataProximaDose)}` : ''}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhuma vacina registrada.</p>
            )}
          </Cartao>
        )}
        {liberada('exames') && (
          <Cartao titulo={SECAO.exames}>
            {podeEditar && (
              <Botao variante="secundaria" onClick={() => setRegistrando('exame')}>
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
                        <Botao variante="texto" onClick={() => void abrirExame('excluir', e.id!)} aria-label={`Excluir o exame ${e.tipoExame}`}>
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
          </Cartao>
        )}
        {liberada('medicamentos') && (
          <Cartao titulo={SECAO.medicamentos}>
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
          </Cartao>
        )}
        {liberada('alergias') && (
          <Cartao titulo={SECAO.alergias}>
            {podeEditar && (
              <Botao variante="secundaria" onClick={() => setRegistrando('alergia')}>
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
                            variante="texto"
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
          </Cartao>
        )}
      </div>

      {linha && (
        <Cartao titulo="Linha do tempo" subtitulo="Do mais recente ao mais antigo.">
          {linha.length === 0 ? (
            <p>Nada registrado.</p>
          ) : (
            <ol className="perfil__linha">
              {[...linha].reverse().map((i, n) => (
                <li key={`${i.referenciaId}-${n}`}>
                  <time dateTime={i.data}>{dataBr(i.data)}</time>
                  <span>
                    <strong>{TIPO_ITEM[i.tipo ?? ''] ?? i.tipo}</strong> · {i.titulo}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Cartao>
      )}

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
