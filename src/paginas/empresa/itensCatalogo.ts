import type { components } from '../../api/esquema';

export type Servico = components['schemas']['Servico'];
export type ServicoEntrada = components['schemas']['ServicoEntrada'];
export type Categoria = ServicoEntrada['categoria'];
export type Recurso = components['schemas']['Recurso'];
export type TipoRecurso = components['schemas']['RecursoEntrada']['tipo'];
export type Cobranca = components['schemas']['CobrancaServico'];
export type Produto = components['schemas']['Produto'];
export type CategoriaProduto = components['schemas']['CategoriaProduto'];

export const CATEGORIAS_PRODUTO: { valor: CategoriaProduto; rotulo: string }[] = [
  { valor: 'ALIMENTACAO', rotulo: 'Ração e alimentação' },
  { valor: 'PETISCO', rotulo: 'Petiscos' },
  { valor: 'HIGIENE', rotulo: 'Higiene' },
  { valor: 'ACESSORIO', rotulo: 'Acessórios' },
  { valor: 'BRINQUEDO', rotulo: 'Brinquedos' },
  { valor: 'MEDICAMENTO', rotulo: 'Medicamentos' },
  { valor: 'OUTRO', rotulo: 'Outros' },
];
export const rotuloCategoriaProduto = (c: CategoriaProduto) => CATEGORIAS_PRODUTO.find((x) => x.valor === c)?.rotulo ?? c;

/** Hospedagem e creche são por diária, salvo escolha da empresa. */
export const cobrancaPadrao = (c: Categoria): Cobranca => (c === 'HOSPEDAGEM' || c === 'CRECHE' ? 'POR_DIARIA' : 'POR_ATENDIMENTO');

export const CATEGORIAS: { valor: Categoria; rotulo: string }[] = [
  { valor: 'CONSULTA', rotulo: 'Consulta' },
  { valor: 'EXAME', rotulo: 'Exame' },
  { valor: 'CIRURGIA', rotulo: 'Cirurgia' },
  { valor: 'VACINACAO', rotulo: 'Vacinação' },
  { valor: 'BANHO_TOSA', rotulo: 'Banho e tosa' },
  { valor: 'HOSPEDAGEM', rotulo: 'Hospedagem' },
  { valor: 'PET_SITTER', rotulo: 'Pet sitter' },
  { valor: 'CRECHE', rotulo: 'Creche' },
  { valor: 'OUTRO', rotulo: 'Outro' },
];

/** O que se cobra por diária (Hospedagem e creche): hotel, creche e cuidado por dia (pet sitter). */
export const CATEGORIAS_DIARIA: Categoria[] = ['HOSPEDAGEM', 'CRECHE', 'PET_SITTER', 'OUTRO'];

export const TIPOS_RECURSO: { valor: TipoRecurso; rotulo: string }[] = [
  { valor: 'SALA', rotulo: 'Sala' },
  { valor: 'EQUIPAMENTO', rotulo: 'Equipamento' },
  { valor: 'BAIA', rotulo: 'Baia ou quarto' },
  { valor: 'TURMA', rotulo: 'Turma da creche' },
  { valor: 'VEICULO', rotulo: 'Veículo' },
  { valor: 'OUTRO', rotulo: 'Outro' },
];

export const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const rotuloCategoria = (c: Categoria) => CATEGORIAS.find((x) => x.valor === c)?.rotulo ?? c;
export const rotuloTipo = (t: TipoRecurso) => TIPOS_RECURSO.find((x) => x.valor === t)?.rotulo ?? t;

/** Recebe estadias: baia ou quarto, turma da creche ou espaço com mais de uma vaga (como a API). */
export const serveParaEstadia = (r: { tipo: string; capacidade: number }) =>
  r.tipo === 'BAIA' || r.tipo === 'TURMA' || r.capacidade > 1;
