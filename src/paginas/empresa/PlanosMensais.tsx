import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Dialogo } from '../../componentes';
import { FiltrosCatalogo, NadaComFiltro } from './FiltrosCatalogo';
import { contem, naSituacao, SEM_FILTRO } from './filtroCatalogo';
import type { FiltroCatalogo } from './filtroCatalogo';
import { mensagemDoErro } from '../admin/erros';
import { reais } from './contas';
import type { Servico } from './itensCatalogo';

type Plano = components['schemas']['PlanoCliente'];
type Item = { servicoId: string; quantidadeMes: string };

const VAZIO = { nome: '', descricao: '', valorMensal: '', ativo: true, itens: [{ servicoId: '', quantidadeMes: '4' }] as Item[] };

/**
 * Planos mensais para os clientes (UC-64): por exemplo, 4 banhos por mês por um valor fixo. O
 * tutor assina pelo app (cobrança automática no cartão, quando a empresa recebe pelo Mercado
 * Pago) ou a empresa assina para o pet, com a mensalidade paga no app ou no local.
 */
export function PlanosMensais({
  empresaId,
  servicos,
  podeEditar,
  pedidoNovo = 0,
  filtro = SEM_FILTRO,
  aoMudarFiltro = () => undefined,
}: {
  empresaId: string;
  servicos: Servico[];
  podeEditar: boolean;
  /** Muda quando o botão "Novo plano mensal" do topo da tela é clicado. */
  pedidoNovo?: number;
  /** Busca e filtros da aba, guardados pelo Catálogo como nas outras abas. */
  filtro?: FiltroCatalogo;
  aoMudarFiltro?: (f: FiltroCatalogo) => void;
}) {
  const [planos, setPlanos] = useState<Plano[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [editando, setEditando] = useState<Plano | 'novo' | null>(null);
  const [form, setForm] = useState(VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const porAtendimento = servicos.filter((s) => s.cobranca !== 'POR_DIARIA' && s.ativo !== false);
  const termo = filtro.busca.trim().toLowerCase();
  const filtrados = (planos ?? []).filter(
    (p) =>
      (contem(p.nome, termo) || contem(p.descricao, termo) || p.itens.some((i) => contem(i.servico, termo))) &&
      (!filtro.grupo || p.itens.some((i) => i.servicoId === filtro.grupo)) &&
      naSituacao(p.ativo, filtro.situacao),
  );
  // Só os serviços que aparecem em algum plano entram no filtro "Cobre o serviço".
  const cobertos = [...new Map((planos ?? []).flatMap((p) => p.itens.map((i) => [i.servicoId, i.servico ?? 'Serviço']))).entries()]
    .map(([valor, rotulo]) => ({ valor, rotulo }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));

  useEffect(() => {
    if (pedidoNovo > 0) abrir('novo');
    // abrir só depende de setters; reage só ao clique no botão do topo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoNovo]);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api.GET('/empresas/{empresaId}/planos', { params: { path: { empresaId } } }).then(({ data }) => {
      if (ativo) setPlanos(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, versao]);

  function abrir(p: Plano | 'novo') {
    setErro(null);
    setEditando(p);
    setForm(
      p === 'novo'
        ? VAZIO
        : {
            nome: p.nome,
            descricao: p.descricao ?? '',
            valorMensal: String(p.valorMensal).replace('.', ','),
            ativo: p.ativo,
            itens: p.itens.map((i) => ({ servicoId: i.servicoId, quantidadeMes: String(i.quantidadeMes) })),
          },
    );
  }

  async function salvar() {
    const corpo = {
      nome: form.nome.trim(),
      descricao: form.descricao.trim() || undefined,
      valorMensal: Number(form.valorMensal.replace(/\./g, '').replace(',', '.')),
      ativo: form.ativo,
      itens: form.itens.filter((i) => i.servicoId).map((i) => ({ servicoId: i.servicoId, quantidadeMes: Number(i.quantidadeMes) })),
    };
    if (!corpo.nome || !(corpo.valorMensal >= 0) || corpo.itens.length === 0) {
      setErro('Dê um nome, o valor por mês e pelo menos um serviço.');
      return;
    }
    setSalvando(true);
    const { error } =
      editando === 'novo'
        ? await api.POST('/empresas/{empresaId}/planos', { params: { path: { empresaId } }, body: corpo })
        : await api.PUT('/planos/{planoId}', { params: { path: { planoId: (editando as Plano).id } }, body: corpo });
    setSalvando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    setAviso(editando === 'novo' ? `Plano ${corpo.nome} criado` : `Plano ${corpo.nome} alterado (vale para os próximos meses)`);
    setEditando(null);
    setVersao((v) => v + 1);
  }

  return (
    <>
      {planos !== null && planos.length > 0 && (
        <FiltrosCatalogo
          filtro={filtro}
          aoMudar={aoMudarFiltro}
          rotuloBusca="Buscar plano"
          rotuloGrupo="Cobre o serviço"
          grupos={cobertos}
        />
      )}
    <div className="preenche preenche--rola catalogo__painel" id="catalogo-painel" role="tabpanel" aria-labelledby="catalogo-aba-planos">
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}
      {planos === null ? (
        <p role="status">Carregando…</p>
      ) : planos.length === 0 ? (
        <Alerta
          tipo="info"
          titulo="Nenhum plano mensal"
          mensagem="Crie um plano (ex.: 4 banhos por mês) em + Novo plano mensal, e os clientes assinam pelo app, com cobrança automática no cartão."
        />
      ) : filtrados.length === 0 ? (
        <NadaComFiltro aoLimpar={() => aoMudarFiltro(SEM_FILTRO)} />
      ) : (
        <div className="logs__tabela" role="region" aria-label="Planos mensais" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Plano</th>
                <th scope="col">O que cobre por mês</th>
                <th scope="col">Valor por mês</th>
                <th scope="col">Assinantes</th>
                <th scope="col">Situação</th>
                {podeEditar && <th scope="col">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {filtrados.map((p) => (
                <tr key={p.id} className={p.ativo ? undefined : 'catalogo__linha--inativa'}>
                  <td>
                    <span className="catalogo__plano-nome">{p.nome}</span>
                    <span className="catalogo__ajuda">
                      {p.cobrancaAutomatica ? 'Cobrança automática disponível' : 'Mensalidade paga no local'}
                    </span>
                  </td>
                  <td>{p.itens.map((i) => `${i.quantidadeMes}× ${i.servico}`).join(' · ')}</td>
                  <td>{reais(p.valorMensal)}</td>
                  <td>
                    {p.assinantes ?? 0} {p.assinantes === 1 ? 'pet' : 'pets'}
                  </td>
                  <td>{p.ativo ? 'Ativo' : 'Inativo'}</td>
                  {podeEditar && (
                    <td>
                      <Botao variante="secundaria" aria-label={`Alterar o plano ${p.nome}`} onClick={() => abrir(p)}>
                        Alterar
                      </Botao>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialogo
        aberto={editando !== null}
        titulo={editando === 'novo' ? 'Novo plano mensal' : 'Alterar plano'}
        aoFechar={() => setEditando(null)}
        acoes={
          <>
            <Botao carregando={salvando} onClick={() => void salvar()}>
              {editando === 'novo' ? 'Criar plano' : 'Salvar alteração'}
            </Botao>
            <Botao variante="texto" onClick={() => setEditando(null)}>
              Cancelar
            </Botao>
          </>
        }
      >
        {erro && <Alerta tipo="erro" titulo="Plano não salvo" mensagem={erro} />}
        <Campo rotulo="Nome do plano" maxLength={120} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        <Campo
          rotulo="Valor por mês (R$)"
          inputMode="decimal"
          value={form.valorMensal}
          onChange={(e) => setForm({ ...form, valorMensal: e.target.value })}
        />
        <label className="admin__selecao">
          Descrição (opcional)
          <textarea rows={2} maxLength={500} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
        </label>
        <fieldset className="catalogo__exigidos">
          <legend>O que o plano cobre por mês</legend>
          {form.itens.map((item, i) => (
            <div key={i} className="catalogo__plano-item">
              <label className="admin__selecao">
                Serviço
                <select
                  value={item.servicoId}
                  onChange={(e) => setForm({ ...form, itens: form.itens.map((x, j) => (j === i ? { ...x, servicoId: e.target.value } : x)) })}
                >
                  <option value="">Escolha</option>
                  {porAtendimento.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome}
                    </option>
                  ))}
                </select>
              </label>
              <Campo
                rotulo="Vezes por mês"
                type="number"
                min={1}
                max={31}
                value={item.quantidadeMes}
                onChange={(e) => setForm({ ...form, itens: form.itens.map((x, j) => (j === i ? { ...x, quantidadeMes: e.target.value } : x)) })}
              />
              {form.itens.length > 1 && (
                <Botao variante="texto" icone="close" onClick={() => setForm({ ...form, itens: form.itens.filter((_, j) => j !== i) })}>
                  Tirar
                </Botao>
              )}
            </div>
          ))}
          {form.itens.length < 10 && (
            <Botao variante="texto" icone="plus" onClick={() => setForm({ ...form, itens: [...form.itens, { servicoId: '', quantidadeMes: '1' }] })}>
              Outro serviço
            </Botao>
          )}
        </fieldset>
        <label className="catalogo__ativo">
          <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
          Ativo: os tutores veem e podem assinar
        </label>
      </Dialogo>
    </div>
    </>
  );
}
