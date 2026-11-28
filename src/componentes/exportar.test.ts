import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gerarCsv, gerarXlsx, zipSemCompressao } from './exportar';

describe('Exportar tabela', () => {
  it('deve gerar o CSV com ponto e vírgula, BOM e aspas quando preciso', async () => {
    const bytes = new Uint8Array(await gerarCsv(['Tutor', 'Valor'], [['Ana; Souza', 120.5], ['Bruno "Bru"', null]]).arrayBuffer());
    // BOM do UTF-8 no começo: o Excel abre com os acentos certos.
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toBe('Tutor;Valor\r\n"Ana; Souza";120,5\r\n"Bruno ""Bru""";\r\n');
  });

  it('deve montar um ZIP válido com as partes do .xlsx', async () => {
    const blob = gerarXlsx('Pagamentos', ['Data', 'Valor'], [['25/11/2026', 120], ['24/11/2026 <b>', 90.5]]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    // Assinatura do ZIP e do fim do diretório central.
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const fim = bytes.slice(-22);
    expect([...fim.slice(0, 4)]).toEqual([0x50, 0x4b, 0x05, 0x06]);
    expect(fim[8]).toBe(6);
    const texto = new TextDecoder().decode(bytes);
    expect(texto).toContain('xl/worksheets/sheet1.xml');
    expect(texto).toContain('&lt;b&gt;');
    expect(texto).toContain('<v>90.5</v>');
    if (process.env.XLSX_SAIDA) writeFileSync(process.env.XLSX_SAIDA, bytes);
  });

  it('deve calcular o CRC de cada arquivo do ZIP', () => {
    const zip = zipSemCompressao([{ nome: 'a.txt', conteudo: 'abc' }]);
    const crc = new DataView(zip.buffer).getUint32(14, true);
    expect(crc).toBe(0x352441c2);
  });
});
