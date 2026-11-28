import { Botao } from './Botao';
import { baixar, gerarCsv, gerarXlsx } from './exportar';
import type { Celula } from './exportar';

interface Props {
  /** Nome do arquivo, sem extensão (ex.: pagamentos-2026-11). */
  arquivo: string;
  /** Nome da aba no Excel. */
  aba: string;
  cabecalho: string[];
  linhas: () => Celula[][];
  desabilitado?: boolean;
}

/** Baixar a tabela como planilha: Excel (.xlsx) ou CSV. */
export function BotoesExportar({ arquivo, aba, cabecalho, linhas, desabilitado }: Props) {
  return (
    <div className="exportar" role="group" aria-label="Baixar a tabela">
      <Botao variante="secundaria" disabled={desabilitado} onClick={() => baixar(gerarXlsx(aba, cabecalho, linhas()), `${arquivo}.xlsx`)}>
        Baixar Excel
      </Botao>
      <Botao variante="secundaria" disabled={desabilitado} onClick={() => baixar(gerarCsv(cabecalho, linhas()), `${arquivo}.csv`)}>
        Baixar CSV
      </Botao>
    </div>
  );
}
