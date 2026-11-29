import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Campo, Cartao } from '../../componentes';
import { BotoesExportar } from '../../componentes/BotoesExportar';
import { mensagemDoErro } from './erros';
import { PrecosDasAssinaturas } from './PrecosDasAssinaturas';
import './admin.css';

type Financeiro = components['schemas']['FinanceiroPlataforma'];

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = (d?: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR') : '');
const STATUS: Record<string, string> = {
  ATIVA: 'Ativa',
  CANCELADA: 'Cancelada (vale até o fim)',
  TESTE: 'Em teste grátis',
  PENDENTE: 'Esperando autorização',
  ATRASADA: 'Cobrança atrasada',
};

/**
 * Receita do Jaguara (UC-65): PANTERA dos tutores, plano Enterprise das empresas e a taxa sobre
 * os pagamentos dos tutores às empresas, mês a mês, com as assinaturas para conferir e exportar.
 */
export function Receita() {
  const [mes, setMes] = useState(() => new Date().toISOString().slice(0, 7));
  const [dados, setDados] = useState<Financeiro | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tipo, setTipo] = useState<'' | 'PANTERA' | 'ENTERPRISE'>('');
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    void api.GET('/admin/financeiro', { params: { query: { mes } } }).then(({ data, error }) => {
      if (!ativo) return;
      if (error) setErro(mensagemDoErro(error));
      else setDados(data);
    });
    return () => {
      ativo = false;
    };
  }, [mes, versao]);

  const assinaturas = (dados?.assinaturas ?? []).filter((a) => !tipo || a.tipo === tipo);

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho">
        <div>
          <h1>Receita do Jaguara</h1>
          <p className="pagina__descricao">
            O que entra na conta do Jaguara: PANTERA, plano Enterprise e a taxa sobre os pagamentos às empresas.
          </p>
        </div>
      </div>
      {erro && <Alerta tipo="erro" titulo="Não foi possível abrir a receita" mensagem={erro} />}
      {dados?.modo === 'SIMULADO' && (
        <>
          <Alerta
            tipo="info"
            titulo="Pagamentos em modo simulado"
            mensagem="Nenhuma conta do Mercado Pago está configurada: os valores são de demonstração e nenhum dinheiro de verdade entrou."
          />
          <Link to="/admin/recebimentos">Configurar a conta do Jaguara</Link>
        </>
      )}
      <PrecosDasAssinaturas aoSalvar={() => setVersao((v) => v + 1)} />
      <div className="receita__filtros">
        <Campo rotulo="Mês" type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} />
      </div>
      {dados && (
        <>
          <div className="receita__resumo">
            <Cartao titulo="PANTERA" subtitulo={`${reais(dados.pantera.precoMensal)} por mês`}>
              <strong className="receita__valor">{reais(dados.pantera.receitaMes)}</strong>
              <span>recebido no mês</span>
              <span>
                {dados.pantera.ativos} assinantes, {dados.pantera.automaticos} com renovação automática
              </span>
            </Cartao>
            <Cartao titulo="Plano Enterprise" subtitulo="Cobrança automática das empresas">
              <strong className="receita__valor">{reais(dados.enterprise.receitaMensalPrevista)}</strong>
              <span>por mês, das assinaturas ativas</span>
              {dados.enterprise.planos.map((p) => (
                <span key={p.plano}>
                  {p.nome} ({reais(p.precoMensal)}): {p.ativas} ativas, {p.emTeste} em teste, {p.atrasadas} atrasadas
                </span>
              ))}
            </Cartao>
            <Cartao titulo="Taxa sobre as empresas" subtitulo={`${dados.empresas.taxaPercentual.toLocaleString('pt-BR')}% por pagamento`}>
              <strong className="receita__valor">{reais(dados.empresas.taxaEstimada)}</strong>
              <span>de {reais(dados.empresas.recebidoPeloApp)} que os tutores pagaram às empresas pelo app</span>
            </Cartao>
          </div>

          <div className="pagina__cabecalho">
            <h2>Assinaturas</h2>
            <label className="admin__selecao">
              Mostrar
              <select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
                <option value="">Todas</option>
                <option value="PANTERA">PANTERA</option>
                <option value="ENTERPRISE">Enterprise</option>
              </select>
            </label>
          </div>
          <BotoesExportar
            arquivo={`assinaturas-${mes}`}
            aba="Assinaturas"
            desabilitado={assinaturas.length === 0}
            cabecalho={['Tipo', 'Nome', 'E-mail', 'Plano', 'Situação', 'Valor mensal', 'Renovação automática', 'Vale até', 'Desde']}
            linhas={() =>
              assinaturas.map((a) => [
                a.tipo === 'PANTERA' ? 'PANTERA' : 'Enterprise',
                a.nome,
                a.email,
                a.plano,
                STATUS[a.status] ?? a.status,
                a.valorMensal,
                a.renovacaoAutomatica ? 'Sim' : 'Não',
                dia(a.fimPeriodo),
                dia(a.desde),
              ])
            }
          />
          {assinaturas.length === 0 ? (
            <p className="pagina__descricao">Nenhuma assinatura.</p>
          ) : (
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Quem</th>
                  <th scope="col">Plano</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Valor</th>
                  <th scope="col">Renova sozinho</th>
                  <th scope="col">Vale até</th>
                </tr>
              </thead>
              <tbody>
                {assinaturas.map((a) => (
                  <tr key={`${a.tipo}-${a.id}`}>
                    <td data-rotulo="Quem">
                      {a.nome}
                      <span className="receita__email">{a.email}</span>
                    </td>
                    <td data-rotulo="Plano">{a.plano}</td>
                    <td data-rotulo="Situação">{STATUS[a.status] ?? a.status}</td>
                    <td data-rotulo="Valor">{reais(a.valorMensal)}</td>
                    <td data-rotulo="Renova sozinho">{a.renovacaoAutomatica ? 'Sim, no cartão' : 'Não'}</td>
                    <td data-rotulo="Vale até">{dia(a.fimPeriodo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
