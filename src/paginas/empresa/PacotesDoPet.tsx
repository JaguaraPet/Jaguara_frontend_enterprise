import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, Dialogo } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import { reais, SITUACAO_CONTA } from './contas';
import type { Servico } from './itensCatalogo';
import { RecebimentoNoLocal } from './RecebimentoNoLocal';
import './pagamentos.css';

type Pacote = components['schemas']['Pacote'];

/**
 * Pacotes de diárias do pet (creche, hospedagem, cuidado diurno): a empresa vende, acompanha as
 * diárias que sobram e registra o pagamento. Cada estadia marcada para o pet usa o pacote sozinha.
 */
export function PacotesDoPet({ petId, petNome, servicos }: { petId: string; petNome: string; servicos: Servico[] }) {
  const usuario = useUsuario();
  const podeVender = usuario?.permissoes.includes('agenda:editar') ?? false;
  const podeRegistrar = usuario?.permissoes.includes('pagamento:registrar') ?? false;
  const [pacotes, setPacotes] = useState<Pacote[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [vendendo, setVendendo] = useState(false);
  const [form, setForm] = useState({ servicoId: '', diarias: '10', valor: '', validoAte: '' });
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [recebendo, setRecebendo] = useState<Pacote | null>(null);

  useEffect(() => {
    let ativo = true;
    void api.GET('/pacotes', { params: { query: { petId } } }).then(({ data }) => {
      if (ativo) setPacotes(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [petId, versao]);

  function abrirVenda() {
    const primeiro = servicos[0];
    setForm({
      servicoId: primeiro?.id ?? '',
      diarias: '10',
      valor: primeiro ? (primeiro.preco * 10 * 0.9).toFixed(2).replace('.', ',') : '',
      validoAte: '',
    });
    setErro(null);
    setVendendo(true);
  }

  async function vender() {
    const valor = Number(form.valor.replace(/\./g, '').replace(',', '.'));
    if (!form.servicoId || !(valor >= 0) || form.valor.trim() === '') {
      setErro('Escolha o serviço e informe o valor do pacote.');
      return;
    }
    setEnviando(true);
    setErro(null);
    const { error } = await api.POST('/pacotes', {
      body: {
        petId,
        servicoId: form.servicoId,
        diarias: Math.max(1, Math.round(Number(form.diarias) || 1)),
        valor,
        ...(form.validoAte ? { validoAte: form.validoAte } : {}),
      },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDoErro(error));
      return;
    }
    setVendendo(false);
    setAviso(`Pacote vendido para ${petNome}. O tutor paga pelo app ou no local.`);
    setVersao((v) => v + 1);
  }

  async function cancelar(p: Pacote) {
    const { error } = await api.POST('/pacotes/{pacoteId}/cancelamento', { params: { path: { pacoteId: p.id } } });
    if (error) {
      setAviso(mensagemDoErro(error));
      return;
    }
    setAviso('Pacote cancelado.');
    setVersao((v) => v + 1);
  }

  const servicoEscolhido = servicos.find((s) => s.id === form.servicoId);
  const avulso = servicoEscolhido ? servicoEscolhido.preco * (Number(form.diarias) || 0) : 0;

  return (
    <Cartao
      titulo="Pacotes de diárias"
      subtitulo="Cada estadia marcada para o pet usa as diárias do pacote, e o preço sai zero. Cancelou a estadia, a diária volta."
    >
      {aviso && <Alerta tipo="sucesso" titulo={aviso} />}
      {podeVender && servicos.length > 0 && (
        <Botao icone="plus" onClick={abrirVenda}>
          Vender pacote
        </Botao>
      )}
      {pacotes === null ? (
        <p role="status">Carregando…</p>
      ) : pacotes.length === 0 ? (
        <p>{petNome} não tem pacote.</p>
      ) : (
        <ul className="pacotes__lista">
          {pacotes.map((p) => (
            <li key={p.id} className={p.cancelado ? 'pacotes__item pacotes__item--cancelado' : 'pacotes__item'}>
              <div>
                <strong>{p.servico}</strong>
                <span>
                  {p.diariasRestantes} de {p.diariasTotal} diárias sobrando
                  {p.validoAte ? ` · vale até ${new Date(`${p.validoAte}T12:00:00`).toLocaleDateString('pt-BR')}` : ''}
                  {p.cancelado ? ' · cancelado' : ''}
                </span>
                <span className="pacotes__barra" aria-hidden="true">
                  <span style={{ width: `${(p.diariasUsadas / p.diariasTotal) * 100}%` }} />
                </span>
              </div>
              <div className="pacotes__conta">
                <span>{reais(p.valor)}</span>
                <span className={`conta-situacao conta-situacao--${p.situacaoPagamento.toLowerCase()}`}>{SITUACAO_CONTA[p.situacaoPagamento]}</span>
                {!p.cancelado && podeRegistrar && p.saldo > 0 && (
                  <Botao variante="texto" className="botao--compacto" icone="cash-multiple" onClick={() => setRecebendo(p)}>
                    Recebi no local
                  </Botao>
                )}
                {!p.cancelado && podeVender && p.diariasUsadas === 0 && p.pago === 0 && (
                  <Botao variante="perigo-suave" className="botao--compacto" icone="close" onClick={() => void cancelar(p)}>
                    Cancelar pacote
                  </Botao>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialogo
        aberto={vendendo}
        titulo={`Vender pacote para ${petNome}`}
        aoFechar={() => setVendendo(false)}
        acoes={
          <>
            <Botao variante="texto" onClick={() => setVendendo(false)}>
              Cancelar
            </Botao>
            <Botao carregando={enviando} onClick={() => void vender()}>
              Vender pacote
            </Botao>
          </>
        }
      >
        {erro && <Alerta tipo="erro" titulo="Pacote não vendido" mensagem={erro} />}
        <label className="admin__selecao">
          Serviço
          <select value={form.servicoId} onChange={(e) => setForm({ ...form, servicoId: e.target.value })}>
            {servicos.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome} · {reais(s.preco)} a diária
              </option>
            ))}
          </select>
        </label>
        <Campo rotulo="Diárias" type="number" min={1} max={365} value={form.diarias} onChange={(e) => setForm({ ...form, diarias: e.target.value })} />
        <Campo
          rotulo="Valor do pacote (R$)"
          inputMode="decimal"
          value={form.valor}
          onChange={(e) => setForm({ ...form, valor: e.target.value })}
          ajuda={avulso > 0 ? `Avulso sairia ${reais(avulso)}.` : undefined}
        />
        <Campo rotulo="Vale até (opcional)" type="date" value={form.validoAte} onChange={(e) => setForm({ ...form, validoAte: e.target.value })} />
      </Dialogo>

      <RecebimentoNoLocal
        alvo={recebendo ? { pacoteId: recebendo.id } : null}
        descricao={recebendo ? `Pacote de ${recebendo.diariasTotal} diárias · ${recebendo.servico}` : ''}
        saldo={recebendo?.saldo ?? 0}
        aoFechar={() => setRecebendo(null)}
        aoRegistrar={(texto) => {
          setRecebendo(null);
          setAviso(texto);
          setVersao((v) => v + 1);
        }}
      />
    </Cartao>
  );
}
