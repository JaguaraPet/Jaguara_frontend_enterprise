import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Cartao, Dialogo } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { mensagemDoErro } from '../admin/erros';
import { reais } from './contas';
import { RecebimentoNoLocal } from './RecebimentoNoLocal';
import './pagamentos.css';

type Plano = components['schemas']['PlanoCliente'];
type Assinatura = components['schemas']['AssinaturaCliente'];

const SITUACAO: Record<Assinatura['status'], string> = {
  PENDENTE: 'Esperando o primeiro pagamento',
  ATIVA: 'Ativo',
  ATRASADA: 'Mensalidade em aberto',
  CANCELADA: 'Cancelado',
};

/**
 * Planos mensais do pet (UC-64): a empresa assina um plano para o cliente, acompanha o que foi
 * usado no mês, recebe a mensalidade no local e cancela. Os serviços do plano saem com preço zero
 * na agenda enquanto houver saldo no mês.
 */
export function PlanosDoPet({ petId, petNome }: { petId: string; petNome: string }) {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeAssinar = usuario?.permissoes.includes('agenda:editar') ?? false;
  const podeReceber = usuario?.permissoes.includes('pagamento:registrar') ?? false;
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [assinaturas, setAssinaturas] = useState<Assinatura[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [assinando, setAssinando] = useState(false);
  const [planoId, setPlanoId] = useState('');
  const [cancelando, setCancelando] = useState<Assinatura | null>(null);
  const [recebendo, setRecebendo] = useState<Assinatura | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);

  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    void Promise.all([
      api.GET('/empresas/{empresaId}/planos', { params: { path: { empresaId } } }),
      api.GET('/planos-assinados', { params: { query: { petId } } }),
    ]).then(([p, a]) => {
      if (!ativo) return;
      setPlanos((p.data ?? []).filter((x) => x.ativo));
      setAssinaturas(a.data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId, petId, versao]);

  async function assinar() {
    const { data, error } = await api.POST('/planos-assinados', { body: { planoId, petId } });
    if (error || !data) {
      setAviso({ tipo: 'erro', titulo: 'Plano não assinado', mensagem: mensagemDoErro(error) });
      return;
    }
    setAssinando(false);
    setAviso({
      tipo: 'sucesso',
      titulo: `Plano ${data.plano} assinado para ${petNome}`,
      mensagem: 'A primeira mensalidade fica em Pagamentos > A receber até o pagamento (pelo app ou no local).',
    });
    setVersao((v) => v + 1);
  }

  async function cancelar(a: Assinatura) {
    const { error } = await api.POST('/planos-assinados/{assinaturaId}/cancelamento', { params: { path: { assinaturaId: a.id } } });
    setCancelando(null);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Plano não cancelado', mensagem: mensagemDoErro(error) });
      return;
    }
    setAviso({ tipo: 'sucesso', titulo: `Plano ${a.plano} cancelado`, mensagem: 'Vale até o fim do mês já pago.' });
    setVersao((v) => v + 1);
  }

  if (planos.length === 0 && (assinaturas ?? []).length === 0) return null;

  return (
    <Cartao titulo="Planos mensais" subtitulo={`Os serviços do plano saem com preço zero na agenda enquanto houver saldo no mês.`}>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      {(assinaturas ?? []).length === 0 ? (
        <p className="pagina__descricao">{petNome} não tem plano.</p>
      ) : (
        <ul className="pacotes__lista">
          {(assinaturas ?? []).map((a) => (
            <li key={a.id} className="pacotes__item">
              <strong>
                {a.plano} · {reais(a.valorMensal)} por mês
              </strong>
              <span>
                {SITUACAO[a.status]}
                {a.automatica ? ' · cobrança automática no cartão' : ' · mensalidade paga no app ou no local'}
                {a.periodoAte ? ` · pago até ${new Date(a.periodoAte).toLocaleDateString('pt-BR')}` : ''}
              </span>
              {a.usos.map((u) => (
                <span key={u.servicoId}>
                  {u.servico}: {u.usados} de {u.total} neste mês
                </span>
              ))}
              <span className="admin__acoes">
                {podeReceber && !a.automatica && (a.status === 'PENDENTE' || a.status === 'ATRASADA') && (
                  <Botao icone="cash-check" onClick={() => setRecebendo(a)}>
                    Recebi no local
                  </Botao>
                )}
                {podeAssinar && a.status !== 'CANCELADA' && (
                  <Botao variante="texto" onClick={() => setCancelando(a)}>
                    Cancelar plano
                  </Botao>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {podeAssinar && planos.length > 0 && (
        <Botao
          variante="secundaria"
          icone="plus"
          onClick={() => {
            setPlanoId(planos[0].id);
            setAssinando(true);
          }}
        >
          Assinar plano
        </Botao>
      )}

      <Dialogo
        aberto={assinando}
        titulo={`Assinar plano para ${petNome}`}
        aoFechar={() => setAssinando(false)}
        acoes={
          <>
            <Botao disabled={!planoId} onClick={() => void assinar()}>
              Assinar
            </Botao>
            <Botao variante="texto" onClick={() => setAssinando(false)}>
              Cancelar
            </Botao>
          </>
        }
      >
        <label className="admin__selecao">
          Plano
          <select value={planoId} onChange={(e) => setPlanoId(e.target.value)}>
            {planos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome} · {reais(p.valorMensal)} por mês
              </option>
            ))}
          </select>
        </label>
        <p className="pagina__descricao">
          A mensalidade é paga pelo tutor no app ou aqui, no Recebi no local. Para a cobrança automática no cartão, o tutor assina
          pelo app.
        </p>
      </Dialogo>

      <Dialogo
        aberto={cancelando !== null}
        titulo={`Cancelar o plano ${cancelando?.plano ?? ''}?`}
        aoFechar={() => setCancelando(null)}
        acoes={
          <>
            <Botao variante="perigo" onClick={() => cancelando && void cancelar(cancelando)}>
              Cancelar plano
            </Botao>
            <Botao variante="texto" onClick={() => setCancelando(null)}>
              Manter
            </Botao>
          </>
        }
      >
        <p>Nada mais é cobrado. O que já foi pago vale até o fim do mês.</p>
      </Dialogo>

      <RecebimentoNoLocal
        alvo={recebendo ? { assinaturaClienteId: recebendo.id } : null}
        descricao={recebendo ? `Plano ${recebendo.plano} · mensalidade` : ''}
        saldo={recebendo?.valorMensal ?? 0}
        aoFechar={() => setRecebendo(null)}
        aoRegistrar={(texto) => {
          setRecebendo(null);
          setAviso({ tipo: 'sucesso', titulo: texto });
          setVersao((v) => v + 1);
        }}
      />
    </Cartao>
  );
}
