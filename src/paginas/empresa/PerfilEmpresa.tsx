import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { enviarArquivo } from '../../api/arquivos';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo } from '../../componentes';
import { Abas } from '../../componentes/Abas';
import { useUsuario } from '../../sessao/useUsuario';
import { urlSite } from '../../site/enderecos';
import { mensagemDoErro } from '../admin/erros';
import '../admin/admin.css';
import './perfil-empresa.css';

type Perfil = components['schemas']['PerfilPublico'];
type Forma = components['schemas']['FormaPagamento'];

const FORMAS: { valor: Forma; rotulo: string }[] = [
  { valor: 'PIX', rotulo: 'PIX' },
  { valor: 'CARTAO_CREDITO', rotulo: 'Cartão de crédito' },
  { valor: 'CARTAO_DEBITO', rotulo: 'Cartão de débito' },
  { valor: 'DINHEIRO', rotulo: 'Dinheiro' },
  { valor: 'BOLETO', rotulo: 'Boleto' },
];

type Parte = 'pagina' | 'contato' | 'regras' | 'entrega';
const PARTES: { chave: Parte; rotulo: string }[] = [
  { chave: 'pagina', rotulo: 'Sua página' },
  { chave: 'contato', rotulo: 'Contato e horário' },
  { chave: 'regras', rotulo: 'Pagamento e cancelamento' },
  { chave: 'entrega', rotulo: 'Produtos e entrega' },
];

/**
 * Perfil público da empresa: o que o tutor vê no app ao escolher onde agendar e na página
 * /e/{endereço}, que a empresa divulga no Instagram e no WhatsApp.
 */
export function PerfilEmpresa() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const [parte, setParte] = useState<Parte>('pagina');
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void api
      .GET('/empresas/{empresaId}/perfil-publico', { params: { path: { empresaId } } })
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error) setAviso({ tipo: 'erro', titulo: 'Não foi possível abrir o perfil', mensagem: mensagemDoErro(error) });
        else setPerfil(data);
      });
    return () => {
      ativo = false;
    };
  }, [empresaId]);

  const [enviandoLogo, setEnviandoLogo] = useState(false);

  async function recarregarPerfil() {
    const { data } = await api.GET('/empresas/{empresaId}/perfil-publico', { params: { path: { empresaId } } });
    if (data) setPerfil(data);
  }

  /** Logo: prepara o envio, manda o arquivo direto ao armazenamento e mostra a nova. */
  async function trocarLogo(arquivo: File) {
    setEnviandoLogo(true);
    const { data, error } = await api.POST('/empresas/{empresaId}/logo', {
      params: { path: { empresaId } },
      body: { nomeArquivo: arquivo.name, tamanhoBytes: Math.max(1, arquivo.size) },
    });
    const ok = !error && !!data && (await enviarArquivo(data.urlEnvio, arquivo));
    setEnviandoLogo(false);
    if (!ok) {
      setAviso({ tipo: 'erro', titulo: 'Logo não enviada', mensagem: error ? mensagemDoErro(error) : 'Confira a conexão e tente de novo.' });
      return;
    }
    await recarregarPerfil();
    setAviso({ tipo: 'sucesso', titulo: 'Logo atualizada', mensagem: 'Ela aparece na sua página, no app e no topo do sistema.' });
  }

  async function tirarLogo() {
    const { error } = await api.DELETE('/empresas/{empresaId}/logo', { params: { path: { empresaId } } });
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Logo não removida', mensagem: mensagemDoErro(error) });
      return;
    }
    await recarregarPerfil();
    setAviso({ tipo: 'sucesso', titulo: 'Logo removida', mensagem: 'A página volta a mostrar só o nome.' });
  }

  function mudar<K extends keyof Perfil>(campo: K, valor: Perfil[K]) {
    setPerfil((p) => (p ? { ...p, [campo]: valor } : p));
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!perfil) return;
    setSalvando(true);
    const { data, error } = await api.PATCH('/empresas/{empresaId}/perfil-publico', {
      params: { path: { empresaId } },
      body: {
        slug: perfil.slug ?? undefined,
        descricao: perfil.descricao,
        telefonePublico: perfil.telefonePublico,
        whatsapp: perfil.whatsapp,
        instagram: perfil.instagram,
        horarioFuncionamento: perfil.horarioFuncionamento,
        formasPagamento: perfil.formasPagamento as Forma[],
        politicaCancelamento: perfil.politicaCancelamento,
        pagamentoAntecipado: perfil.pagamentoAntecipado ?? false,
        fazEntrega: perfil.fazEntrega ?? false,
        regrasEntrega: perfil.regrasEntrega ?? null,
      },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Perfil não salvo', mensagem: mensagemDoErro(error) });
      return;
    }
    setPerfil(data);
    setAviso({ tipo: 'sucesso', titulo: 'Perfil salvo', mensagem: 'Os tutores já veem as mudanças no app e na sua página.' });
  }

  if (!perfil) {
    return aviso ? (
      <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />
    ) : (
      <p className="carregando" role="status">
        Carregando…
      </p>
    );
  }

  const linkPagina = `${urlSite().replace(/\/site$/, '')}/e/${perfil.slug ?? ''}`;

  return (
    <div className="pagina perfil-empresa">
      <header className="perfil-empresa__topo">
        <div>
          <h1>Perfil da empresa</h1>
          <p className="pagina__descricao">
            É o que o tutor vê no app ao escolher onde agendar, e a sua página para divulgar.
          </p>
        </div>
        {perfil.slug && (
          <a className="perfil-empresa__ver" href={linkPagina} target="_blank" rel="noreferrer">
            Ver minha página
          </a>
        )}
      </header>

      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}

      <Abas abas={PARTES} ativa={parte} aoMudar={setParte} rotulo="Partes do perfil" id="perfil-empresa" />

      <form
        className="perfil-empresa__form"
        id="perfil-empresa-painel"
        role="tabpanel"
        aria-labelledby={`perfil-empresa-aba-${parte}`}
        onSubmit={(e) => void salvar(e)}
      >
        <section className="perfil-empresa__bloco" aria-labelledby="titulo-pagina" hidden={parte !== 'pagina'}>
          <h2 id="titulo-pagina">Sua página</h2>
          <div className="perfil-empresa__logo">
            {perfil.logoUrl ? (
              <img src={perfil.logoUrl} alt={`Logo de ${perfil.nomeFantasia}`} />
            ) : (
              <span className="perfil-empresa__sem-logo" aria-hidden="true">
                {perfil.nomeFantasia.slice(0, 1)}
              </span>
            )}
            <div className="perfil-empresa__logo-acoes">
              <p className="pagina__descricao">
                {perfil.logoUrl ? 'A logo aparece na sua página, no app e no topo do sistema.' : 'Sem logo, mostramos a inicial do nome.'}
              </p>
              <label className="botao botao--secundaria">
                {enviandoLogo ? 'Enviando…' : perfil.logoUrl ? 'Trocar a logo' : 'Enviar a logo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/heic"
                  className="visualmente-oculto"
                  disabled={enviandoLogo}
                  onChange={(e) => {
                    const arquivo = e.target.files?.[0];
                    e.target.value = '';
                    if (arquivo) void trocarLogo(arquivo);
                  }}
                />
              </label>
              {perfil.logoUrl && (
                <Botao variante="texto" onClick={() => void tirarLogo()}>
                  Tirar a logo
                </Botao>
              )}
            </div>
          </div>
          <Campo
            rotulo="Endereço da página"
            ajuda={`Fica assim: ${linkPagina}. Use letras minúsculas, números e hífens.`}
            value={perfil.slug ?? ''}
            onChange={(e) => mudar('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
          />
          <label className="admin__selecao">
            Sobre a empresa
            <textarea
              rows={4}
              maxLength={1500}
              placeholder="Conte o que vocês fazem, a equipe e o que diferencia o atendimento."
              value={perfil.descricao ?? ''}
              onChange={(e) => mudar('descricao', e.target.value)}
            />
          </label>
        </section>

        <section className="perfil-empresa__bloco" aria-labelledby="titulo-contato" hidden={parte !== 'contato'}>
          <h2 id="titulo-contato">Contato e horário</h2>
          <div className="perfil-empresa__grade">
            <Campo
              rotulo="Telefone"
              value={perfil.telefonePublico ?? ''}
              onChange={(e) => mudar('telefonePublico', e.target.value)}
            />
            <Campo rotulo="WhatsApp" value={perfil.whatsapp ?? ''} onChange={(e) => mudar('whatsapp', e.target.value)} />
            <Campo
              rotulo="Instagram"
              placeholder="@suaclinica"
              value={perfil.instagram ?? ''}
              onChange={(e) => mudar('instagram', e.target.value)}
            />
          </div>
          <Campo
            rotulo="Horário de funcionamento"
            placeholder="Segunda a sexta, das 8h às 18h · Sábado, das 8h às 12h"
            value={perfil.horarioFuncionamento ?? ''}
            onChange={(e) => mudar('horarioFuncionamento', e.target.value)}
          />
          <p className="perfil-empresa__endereco">
            Endereço: {perfil.enderecoLogradouro}, {perfil.enderecoNumero} · {perfil.enderecoBairro},{' '}
            {perfil.enderecoCidade} - {perfil.enderecoUf}
          </p>
        </section>

        <section className="perfil-empresa__bloco" aria-labelledby="titulo-regras" hidden={parte !== 'regras'}>
          <h2 id="titulo-regras">Pagamento e cancelamento</h2>
          <fieldset className="perfil-empresa__formas">
            <legend>Formas de pagamento aceitas</legend>
            {FORMAS.map((f) => (
              <label key={f.valor}>
                <input
                  type="checkbox"
                  checked={perfil.formasPagamento.includes(f.valor)}
                  onChange={(e) =>
                    mudar(
                      'formasPagamento',
                      e.target.checked
                        ? [...perfil.formasPagamento, f.valor]
                        : perfil.formasPagamento.filter((x) => x !== f.valor),
                    )
                  }
                />
                {f.rotulo}
              </label>
            ))}
          </fieldset>
          <fieldset className="perfil-empresa__formas">
            <legend>Quando o tutor paga pelo app</legend>
            <label>
              <input
                type="radio"
                name="momento-pagamento"
                checked={!perfil.pagamentoAntecipado}
                onChange={() => mudar('pagamentoAntecipado', false)}
              />
              Quando quiser: antes, no dia ou depois (e os adicionais do atendimento depois)
            </label>
            <label>
              <input
                type="radio"
                name="momento-pagamento"
                checked={!!perfil.pagamentoAntecipado}
                onChange={() => mudar('pagamentoAntecipado', true)}
              />
              Antecipado: o app pede o pagamento antes do horário, e a agenda marca quem ainda não pagou
            </label>
          </fieldset>
          <label className="admin__selecao">
            Política de cancelamento
            <textarea
              rows={3}
              maxLength={1500}
              placeholder="Ex.: cancele ou remarque pelo app até 2 horas antes, sem custo."
              value={perfil.politicaCancelamento ?? ''}
              onChange={(e) => mudar('politicaCancelamento', e.target.value)}
            />
          </label>
        </section>

        <section className="perfil-empresa__bloco" aria-labelledby="titulo-entrega" hidden={parte !== 'entrega'}>
          <h2 id="titulo-entrega">Produtos e entrega</h2>
          <p className="pagina__descricao">
            Os tutores clientes veem os produtos no app e reservam para retirar na loja. Se a própria loja entrega, eles também podem
            pedir a entrega; o Jaguara não faz entregas.
          </p>
          <label className="catalogo__ativo">
            <input type="checkbox" checked={!!perfil.fazEntrega} onChange={(e) => mudar('fazEntrega', e.target.checked)} />
            A loja entrega os produtos
          </label>
          {perfil.fazEntrega && (
            <label className="admin__selecao">
              Regras da entrega (bairros, taxa, prazo)
              <textarea
                rows={3}
                maxLength={500}
                placeholder="Ex.: entregamos em Pinheiros e Vila Madalena; grátis acima de R$ 150, abaixo disso R$ 12; pedidos até 15h saem no dia."
                value={perfil.regrasEntrega ?? ''}
                onChange={(e) => mudar('regrasEntrega', e.target.value)}
              />
            </label>
          )}
        </section>

        <div className="admin__acoes">
          <Botao type="submit" carregando={salvando}>
            Salvar perfil
          </Botao>
        </div>
      </form>
    </div>
  );
}
