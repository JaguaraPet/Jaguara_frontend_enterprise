import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao } from '../../componentes';
import { Abas } from '../../componentes/Abas';
import { BotoesExportar } from '../../componentes/BotoesExportar';
import type { Celula } from '../../componentes/exportar';
import { Paginacao } from '../../componentes/Paginacao';
import { usePaginacao } from '../../componentes/usePaginacao';
import { mensagemDoErro } from '../admin/erros';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/admin.css';
import '../admin/logs.css';
import './indicadores.css';
import { AbasDoGrupo } from './AbasDoGrupo';

type Atendimentos = components['schemas']['RelatorioAtendimentos'];
type Financeiro = components['schemas']['RelatorioFinanceiro'];
type Contagem = components['schemas']['ContagemRelatorio'];
type Tipo = 'atendimentos' | 'financeiro';
type Parte = 'resumo' | 'agendamentos';

const PARTES: { chave: Parte; rotulo: string }[] = [
  { chave: 'resumo', rotulo: 'Resumo' },
  { chave: 'agendamentos', rotulo: 'Agendamentos' },
];

const STATUS: Record<string, string> = {
  AGENDADO: 'Agendado',
  CANCELADO: 'Cancelado',
  REALIZADO: 'Realizado',
  NAO_COMPARECEU: 'Não compareceu',
};
const METODO: Record<string, string> = {
  PIX: 'Pix',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
  BOLETO: 'Boleto',
  DINHEIRO: 'Dinheiro',
};

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function TabelaContagem({ titulo, itens, rotulo, valor }: {
  titulo: string;
  itens: Contagem[];
  rotulo?: Record<string, string>;
  valor?: boolean;
}) {
  return (
    <Cartao titulo={titulo}>
      {itens.length === 0 ? (
        <p>Sem dados no período.</p>
      ) : (
        <table className="relatorios__tabela">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Quantidade</th>
              {valor && <th scope="col">Total</th>}
            </tr>
          </thead>
          <tbody>
            {itens.map((c) => (
              <tr key={c.chave}>
                <td>{rotulo?.[c.chave] ?? c.chave}</td>
                <td>{c.quantidade}</td>
                {valor && <td>{reais(c.total ?? 0)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Cartao>
  );
}

/** Primeiro e último dia do mês da data, em AAAA-MM-DD. */
function mesAtual(hoje: Date): { de: string; ate: string } {
  const a = hoje.getFullYear();
  const m = hoje.getMonth();
  const dd = (n: number) => String(n).padStart(2, '0');
  return { de: `${a}-${dd(m + 1)}-01`, ate: `${a}-${dd(m + 1)}-${dd(new Date(a, m + 1, 0).getDate())}` };
}

/** Relatórios da empresa (UC-18, RN22): o tipo financeiro só aparece para quem tem financeiro:ler. */
export function Relatorios() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeFinanceiro = usuario?.permissoes.includes('financeiro:ler') ?? false;
  const [tipo, setTipo] = useState<Tipo>('atendimentos');
  // Abre no mês atual, já com o relatório pronto, em vez de uma página vazia.
  const [inicial] = useState(() => mesAtual(new Date()));
  const [de, setDe] = useState(inicial.de);
  const [ate, setAte] = useState(inicial.ate);
  const [resultado, setResultado] = useState<Atendimentos | Financeiro | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [baixando, setBaixando] = useState(false);

  const parametros = () => ({ path: { empresaId, tipo }, query: { de, ate } });

  async function gerar(evento?: FormEvent) {
    evento?.preventDefault();
    setGerando(true);
    setErro(null);
    const { data, error } = await api.GET('/empresas/{empresaId}/relatorios/{tipo}', {
      params: parametros(),
    });
    setGerando(false);
    if (error) {
      setResultado(null);
      setErro(mensagemDoErro(error));
      return;
    }
    setResultado(typeof data === 'object' ? data : null);
  }

  useEffect(() => {
    if (empresaId) void gerar();
    // Só na abertura: depois, o relatório muda quando a pessoa clica em Gerar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  const [parte, setParte] = useState<Parte>('resumo');
  const lista = resultado?.tipo === 'atendimentos' ? resultado.agendamentos : [];
  const paginas = usePaginacao(lista, 15);

  async function baixarPdf() {
    setBaixando(true);
    const { data, error } = await api.GET('/empresas/{empresaId}/relatorios/{tipo}', {
      params: parametros(),
      headers: { Accept: 'application/pdf' },
      parseAs: 'blob',
    });
    setBaixando(false);
    if (error || !data) {
      setErro(mensagemDoErro(error));
      return;
    }
    const url = URL.createObjectURL(data as Blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${tipo}-${de}-a-${ate}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="pagina pagina--tela">
      <div className="pagina__cabecalho pagina__cabecalho--grupo">
        <h1>Indicadores</h1>
      </div>
      <AbasDoGrupo grupo="indicadores" />

      <form className="indicadores__filtros" onSubmit={gerar} aria-label="Gerar relatório">
        <label className="admin__selecao">
          Relatório
          <select value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)}>
            <option value="atendimentos">Atendimentos (operacional)</option>
            {podeFinanceiro && <option value="financeiro">Financeiro (gerencial)</option>}
          </select>
        </label>
        <Campo rotulo="De" type="date" value={de} onChange={(e) => setDe(e.target.value)} required />
        <Campo rotulo="Até" type="date" value={ate} onChange={(e) => setAte(e.target.value)} required />
        <Botao type="submit" carregando={gerando}>
          Gerar
        </Botao>
      </form>

      {erro && <Alerta tipo="erro" titulo="Relatório não gerado" mensagem={erro} />}

      {resultado && (
        <>
          <div className="relatorios__barra">
            {resultado.tipo === 'atendimentos' ? (
              <Abas abas={PARTES} ativa={parte} aoMudar={setParte} rotulo="Partes do relatório" id="relatorio" />
            ) : (
              <span />
            )}
            <div className="relatorios__baixar">
              <Botao variante="secundaria" carregando={baixando} onClick={() => void baixarPdf()}>
                Baixar PDF
              </Botao>
              <BotoesExportar
                arquivo={`${tipo}-${de}-a-${ate}`}
                aba={resultado.tipo === 'atendimentos' ? 'Atendimentos' : 'Financeiro'}
                cabecalho={
                  resultado.tipo === 'atendimentos'
                    ? ['Data', 'Pet', 'Serviço', 'Profissional', 'Situação']
                    : ['Parte', 'Item', 'Quantidade', 'Total (R$)']
                }
                linhas={(): Celula[][] =>
                  resultado.tipo === 'atendimentos'
                    ? resultado.agendamentos.map((a) => [
                        a.dataHora ? dataHora(a.dataHora) : '',
                        a.pet,
                        a.servico,
                        a.profissional ?? '',
                        STATUS[a.status ?? ''] ?? a.status,
                      ])
                    : [
                        ['Resumo', 'Faturamento', resultado.pagamentosConfirmados, resultado.faturamento],
                        ['Resumo', 'Ticket médio', null, resultado.ticketMedio],
                        ['Resumo', 'Pendentes', resultado.pendentes.quantidade ?? 0, resultado.pendentes.total ?? 0],
                        ...resultado.porServico.map((c): Celula[] => ['Por serviço', c.chave, c.quantidade, c.total ?? null]),
                        ...resultado.porMetodo.map((c): Celula[] => ['Por meio', METODO[c.chave] ?? c.chave, c.quantidade, c.total ?? null]),
                      ]
                }
              />
            </div>
          </div>
          {resultado.tipo === 'atendimentos' && parte === 'agendamentos' ? (
            <>
              <div
                className="logs__tabela preenche preenche--rola"
                id="relatorio-painel"
                role="tabpanel"
                aria-labelledby="relatorio-aba-agendamentos"
                tabIndex={0}
              >
                {resultado.agendamentos.length === 0 ? (
                  <p>Nenhum agendamento no período.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Data</th>
                        <th scope="col">Pet</th>
                        <th scope="col">Serviço</th>
                        <th scope="col">Profissional</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginas.itens.map((a, i) => (
                        <tr key={`${a.dataHora}-${i}`}>
                          <td>{a.dataHora ? dataHora(a.dataHora) : '-'}</td>
                          <td>{a.pet}</td>
                          <td>{a.servico}</td>
                          <td>{a.profissional ?? '-'}</td>
                          <td>{STATUS[a.status ?? ''] ?? a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              <Paginacao
                pagina={paginas.pagina}
                total={paginas.total}
                quantidade={paginas.quantidade}
                aoMudar={paginas.setPagina}
                rotulo="Páginas de agendamentos"
              />
            </>
          ) : (
            <div
              className="preenche preenche--rola relatorios__resultado"
              {...(resultado.tipo === 'atendimentos'
                ? { id: 'relatorio-painel', role: 'tabpanel', 'aria-labelledby': 'relatorio-aba-resumo' }
                : {})}
            >
              {resultado.tipo === 'atendimentos' ? (
                <>
                  <div className="indicadores__numeros">
                    <div className="indicadores__numero">
                      <span>Agendamentos</span>
                      <strong>{resultado.total}</strong>
                    </div>
                    <div className="indicadores__numero">
                      <span>Comparecimento</span>
                      <strong>{resultado.taxaComparecimento.toLocaleString('pt-BR')}%</strong>
                    </div>
                  </div>
                  <div className="relatorios__contagens">
                    <TabelaContagem titulo="Por status" itens={resultado.porStatus} rotulo={STATUS} />
                    <TabelaContagem titulo="Por serviço" itens={resultado.porServico} />
                    <TabelaContagem titulo="Por profissional" itens={resultado.porProfissional} />
                  </div>
                </>
              ) : (
                <>
                  <div className="indicadores__numeros">
                    <div className="indicadores__numero">
                      <span>Faturamento</span>
                      <strong>{reais(resultado.faturamento)}</strong>
                    </div>
                    <div className="indicadores__numero">
                      <span>Ticket médio</span>
                      <strong>{reais(resultado.ticketMedio)}</strong>
                      <small>{resultado.pagamentosConfirmados} pagamentos confirmados</small>
                    </div>
                    <div className="indicadores__numero">
                      <span>Pendentes</span>
                      <strong>{reais(resultado.pendentes.total ?? 0)}</strong>
                      <small>{resultado.pendentes.quantidade ?? 0} pagamentos</small>
                    </div>
                  </div>
                  <div className="relatorios__contagens">
                    <TabelaContagem titulo="Por serviço" itens={resultado.porServico} valor />
                    <TabelaContagem titulo="Por método" itens={resultado.porMetodo} rotulo={METODO} valor />
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
