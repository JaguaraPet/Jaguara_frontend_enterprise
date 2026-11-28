import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/cliente';
import { Alerta, Botao, Campo, Cartao, Dialogo, Icone } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import { CATEGORIAS } from './itensCatalogo';
import type { Categoria, Servico, ServicoEntrada } from './itensCatalogo';
import '../admin/admin.css';
import './catalogo.css';

const VAZIO = { nome: '', descricao: '', categoria: 'CONSULTA' as Categoria, preco: '', duracao: '30', ativo: true };

/**
 * Cadastrar, alterar e excluir um serviço do catálogo (UC-38) numa tela própria. Mudar o preço
 * não muda os agendamentos já marcados (RN27); excluir pede confirmação (FA2 e FA3).
 */
export function EditarServico() {
  const { servicoId } = useParams();
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const navegar = useNavigate();
  const novo = !servicoId;
  const [atual, setAtual] = useState<Servico | null>(null);
  const [form, setForm] = useState(VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [naoAchou, setNaoAchou] = useState(false);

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
        ativo: s.ativo ?? true,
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
      ativo: form.ativo,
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
    void navegar('/catalogo', { state: { aviso } });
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
    void navegar('/catalogo', { state: { aviso: `Serviço ${atual?.nome ?? ''} excluído` } });
  }

  const voltar = (
    <p>
      <Link className="botao-link botao-link--discreto" to="/catalogo">
        <Icone nome="arrow-left" tamanho={18} />
        Voltar para os serviços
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
      <h1>{novo ? 'Novo serviço' : 'Alterar serviço'}</h1>
      {erro && <Alerta tipo="erro" titulo={novo ? 'Serviço não cadastrado' : 'Não foi possível concluir'} mensagem={erro} />}
      {!novo && !atual ? (
        <p role="status">Carregando…</p>
      ) : (
        <Cartao titulo="Dados do serviço" subtitulo="É o que o tutor vê no app ao pedir um agendamento.">
          <form className="catalogo__formulario" onSubmit={(e) => void salvar(e)} aria-label="Serviço">
            <Campo rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
            <label className="admin__selecao">
              Categoria
              <select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value as Categoria })}>
                {CATEGORIAS.map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.rotulo}
                  </option>
                ))}
              </select>
            </label>
            <Campo
              rotulo="Preço (R$)"
              inputMode="decimal"
              value={form.preco}
              onChange={(e) => setForm({ ...form, preco: e.target.value })}
              required
            />
            <Campo
              rotulo="Duração (minutos)"
              type="number"
              min={5}
              step={5}
              value={form.duracao}
              onChange={(e) => setForm({ ...form, duracao: e.target.value })}
              required
            />
            <label className="admin__selecao catalogo__descricao">
              Descrição
              <textarea rows={3} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} required />
            </label>
            <label className="catalogo__descricao catalogo__ativo">
              <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
              Ativo no catálogo: os tutores veem e podem pedir
            </label>
            <div className="admin__acoes catalogo__descricao">
              <Botao type="submit" carregando={salvando}>
                {novo ? 'Cadastrar serviço' : 'Salvar alteração'}
              </Botao>
              <Link className="botao-link botao-link--discreto" to="/catalogo">
                Cancelar
              </Link>
            </div>
          </form>
        </Cartao>
      )}

      {!novo && atual && (
        <Cartao titulo="Excluir serviço" subtitulo="Se ele já foi usado, sai do catálogo e continua nos agendamentos e atendimentos antigos.">
          <Botao variante="perigo" onClick={() => setConfirmando(true)}>
            Excluir serviço
          </Botao>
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
        <p>O serviço sai do catálogo e os tutores não conseguem mais pedi-lo. Agendamentos futuros impedem a exclusão.</p>
      </Dialogo>
    </div>
  );
}
