import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { enviarArquivo } from '../../api/arquivos';
import { api } from '../../api/cliente';
import { Alerta, Botao, Campo, Cartao, Dialogo, Icone } from '../../componentes';
import { marcarMudanca, SEM_RECARREGAR } from '../../layout/EmJanela';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import { EstoqueDoProduto } from './EstoqueDoProduto';
import { CATEGORIAS_PRODUTO } from './itensCatalogo';
import type { CategoriaProduto, Produto } from './itensCatalogo';
import '../admin/admin.css';
import './catalogo.css';

const VAZIO = {
  nome: '',
  descricao: '',
  categoria: 'ALIMENTACAO' as CategoriaProduto,
  preco: '',
  controlaEstoque: false,
  estoque: '0',
  /** Com o estoque neste número ou abaixo, aparece "estoque baixo"; vazio, sem aviso. */
  minimo: '',
  ativo: true,
};

/**
 * Cadastrar e alterar um produto da loja, numa janela por cima do catálogo: nome, tipo, preço,
 * foto, estoque (opcional) e se aparece para os tutores no app. Excluir pede confirmação.
 */
export function EditarProduto() {
  const { produtoId } = useParams();
  const usuario = useUsuario();
  // Preço é dinheiro: só com a permissão de configurar recebimentos, preços e planos.
  const podePreco = usuario?.permissoes.includes('financeiro:configurar') ?? false;
  const empresaId = usuario?.empresaId ?? '';
  const navegar = useNavigate();
  const novo = !produtoId;
  const [atual, setAtual] = useState<Produto | null>(null);
  const [form, setForm] = useState(VAZIO);
  const [foto, setFoto] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [naoAchou, setNaoAchou] = useState(false);
  const [estoqueAberto, setEstoqueAberto] = useState(false);

  useEffect(() => {
    if (novo || !empresaId) return;
    let ativo = true;
    void api.GET('/empresas/{empresaId}/produtos', { params: { path: { empresaId } } }).then(({ data }) => {
      if (!ativo) return;
      const p = (data ?? []).find((x) => x.id === produtoId);
      if (!p) {
        setNaoAchou(true);
        return;
      }
      setAtual(p);
      setForm({
        nome: p.nome,
        descricao: p.descricao ?? '',
        categoria: p.categoria,
        preco: String(p.preco).replace('.', ','),
        controlaEstoque: p.estoque !== undefined && p.estoque !== null,
        estoque: String(p.estoque ?? 0),
        minimo: p.estoqueMinimo !== undefined ? String(p.estoqueMinimo) : '',
        ativo: p.ativo,
      });
    });
    return () => {
      ativo = false;
    };
  }, [novo, empresaId, produtoId]);

  useEffect(() => {
    if (!foto) {
      setPrevia(null);
      return;
    }
    const url = URL.createObjectURL(foto);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    const corpo = {
      nome: form.nome.trim(),
      descricao: form.descricao.trim() || undefined,
      categoria: form.categoria,
      preco: Number(form.preco.replace(/\./g, '').replace(',', '.')),
      // O saldo só vai no cadastro ou ao ligar o controle; depois, muda pela janela do estoque.
      ...(!form.controlaEstoque
        ? { estoque: null }
        : novo || atual?.estoque === undefined || atual?.estoque === null
          ? { estoque: Math.max(0, Math.round(Number(form.estoque) || 0)) }
          : {}),
      estoqueMinimo: form.controlaEstoque && form.minimo.trim() !== '' ? Math.max(0, Math.round(Number(form.minimo) || 0)) : null,
      ativo: form.ativo,
    };
    if (!(corpo.preco >= 0) || form.preco.trim() === '') {
      setErro('Informe o preço.');
      return;
    }
    setSalvando(true);
    setErro(null);
    const { data, error } = novo
      ? await api.POST('/empresas/{empresaId}/produtos', { params: { path: { empresaId } }, body: corpo })
      : await api.PATCH('/produtos/{produtoId}', { params: { path: { produtoId: produtoId! } }, body: corpo });
    if (error || !data) {
      setSalvando(false);
      setErro(mensagemDoErro(error));
      return;
    }
    let fotoFoi = true;
    if (foto) {
      const envio = await api.POST('/produtos/{produtoId}/foto', {
        params: { path: { produtoId: data.id } },
        body: { nomeArquivo: foto.name, tamanhoBytes: foto.size },
      });
      fotoFoi = !!envio.data && (await enviarArquivo(envio.data.urlEnvio, foto));
    }
    setSalvando(false);
    marcarMudanca();
    void navegar('/catalogo?aba=produtos', {
      state: {
        aviso: `${novo ? 'Produto cadastrado' : 'Produto alterado'}: ${corpo.nome}${fotoFoi ? '' : ' (a foto não subiu; tente de novo)'}`,
      },
    });
  }

  async function excluir() {
    setSalvando(true);
    const { error } = await api.DELETE('/produtos/{produtoId}', { params: { path: { produtoId: produtoId! } } });
    setSalvando(false);
    setConfirmando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    void navegar('/catalogo?aba=produtos', { state: { aviso: `Produto excluído: ${atual?.nome ?? ''}` } });
  }

  if (naoAchou) {
    return (
      <div className="pagina pagina--formulario">
        <Alerta tipo="erro" titulo="Produto não encontrado" mensagem="Ele pode ter sido excluído." />
      </div>
    );
  }

  const fotoMostrada = previa ?? atual?.fotoUrl;

  return (
    <div className="pagina pagina--formulario">
      <h1>{novo ? 'Novo produto' : 'Alterar produto'}</h1>
      {erro && <Alerta tipo="erro" titulo={novo ? 'Produto não cadastrado' : 'Não foi possível concluir'} mensagem={erro} />}
      {!novo && !atual ? (
        <p role="status">Carregando…</p>
      ) : (
        <Cartao titulo="Dados do produto" subtitulo="É o que o tutor cliente vê no app para reservar.">
          <form className="catalogo__formulario" onSubmit={(e) => void salvar(e)} aria-label="Produto">
            <div className="catalogo__descricao catalogo__foto-linha">
              {fotoMostrada ? (
                <img src={fotoMostrada} alt="Foto do produto" className="catalogo__produto-foto catalogo__produto-foto--grande" />
              ) : (
                <span className="catalogo__produto-foto catalogo__produto-foto--grande catalogo__produto-foto--vazia" aria-hidden="true">
                  <Icone nome="package-variant-closed" tamanho={36} />
                </span>
              )}
              <label className="admin__selecao">
                Foto (JPG, PNG ou WEBP, até 8 MB)
                <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
              </label>
            </div>
            <Campo rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required maxLength={120} />
            <label className="admin__selecao">
              Tipo
              <select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value as CategoriaProduto })}>
                {CATEGORIAS_PRODUTO.map((c) => (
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
              disabled={!podePreco}
              ajuda={podePreco ? undefined : 'Só quem o Proprietário deixou configurar preços muda o preço.'}
              required
            />
            <label className="catalogo__ativo">
              <input
                type="checkbox"
                checked={form.controlaEstoque}
                onChange={(e) => setForm({ ...form, controlaEstoque: e.target.checked })}
              />
              Controlar o estoque pelo Jaguara
            </label>
            {form.controlaEstoque &&
              (novo || atual?.estoque === undefined || atual?.estoque === null ? (
                <Campo
                  rotulo={novo ? 'Unidades em estoque agora' : 'Unidades em estoque ao ligar o controle'}
                  type="number"
                  min={0}
                  value={form.estoque}
                  onChange={(e) => setForm({ ...form, estoque: e.target.value })}
                  ajuda="Cai sozinho a cada venda e reserva; volta se o pedido for cancelado. Zerado, aparece esgotado no app."
                />
              ) : (
                <div className="campo catalogo__saldo">
                  <span className="campo__rotulo">Unidades em estoque</span>
                  <p>
                    <strong>{atual.estoque}</strong>{' '}
                    <Botao type="button" variante="secundaria" className="botao--compacto" icone="swap-horizontal" onClick={() => setEstoqueAberto(true)}>
                      Entrada, saída ou contagem
                    </Botao>
                  </p>
                  <span className="campo__ajuda">Cai sozinho a cada venda e reserva. Cada mudança fica no histórico, com quem fez.</span>
                </div>
              ))}
            {form.controlaEstoque && (
              <Campo
                rotulo="Avisar com (estoque mínimo)"
                type="number"
                min={0}
                value={form.minimo}
                onChange={(e) => setForm({ ...form, minimo: e.target.value })}
                ajuda="Com esse número ou menos, o produto aparece como estoque baixo no Catálogo. Vazio, sem aviso."
              />
            )}
            <label className="admin__selecao catalogo__descricao">
              Descrição (opcional)
              <textarea rows={3} maxLength={2000} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
            </label>
            <label className="catalogo__descricao catalogo__ativo">
              <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
              Ativo: aparece para os tutores no app
            </label>
            <div className="admin__acoes catalogo__descricao">
              <Botao type="submit" carregando={salvando}>
                {novo ? 'Cadastrar produto' : 'Salvar alteração'}
              </Botao>
              <Link className="botao-link botao-link--discreto" to="/catalogo?aba=produtos" state={SEM_RECARREGAR}>
                Cancelar
              </Link>
              {!novo && atual && (
                <Botao className="admin__acao-direita" variante="perigo-suave" onClick={() => setConfirmando(true)}>
                  Excluir produto
                </Botao>
              )}
            </div>
          </form>
        </Cartao>
      )}
      <Dialogo
        aberto={confirmando}
        titulo={`Excluir ${atual?.nome ?? 'o produto'}?`}
        aoFechar={() => setConfirmando(false)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" carregando={salvando} onClick={() => void excluir()}>
              Excluir
            </Botao>
          </>
        }
      >
        <p>O produto sai da loja no app. Pedidos e atendimentos antigos continuam com ele. Pedido em aberto impede a exclusão.</p>
      </Dialogo>
      {atual && (
        <EstoqueDoProduto
          produtoId={atual.id!}
          nome={atual.nome}
          aberto={estoqueAberto}
          aoFechar={() => setEstoqueAberto(false)}
          aoMudar={(saldo) => {
            setAtual({ ...atual, estoque: saldo });
            marcarMudanca();
          }}
        />
      )}
    </div>
  );
}
