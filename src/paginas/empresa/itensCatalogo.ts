import type { components } from '../../api/esquema';

export type Servico = components['schemas']['Servico'];
export type ServicoEntrada = components['schemas']['ServicoEntrada'];
export type Categoria = ServicoEntrada['categoria'];
export type Recurso = components['schemas']['Recurso'];
export type TipoRecurso = components['schemas']['RecursoEntrada']['tipo'];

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

export const TIPOS_RECURSO: { valor: TipoRecurso; rotulo: string }[] = [
  { valor: 'SALA', rotulo: 'Sala' },
  { valor: 'EQUIPAMENTO', rotulo: 'Equipamento' },
  { valor: 'BAIA', rotulo: 'Baia' },
  { valor: 'VEICULO', rotulo: 'Veículo' },
  { valor: 'OUTRO', rotulo: 'Outro' },
];

export const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const rotuloCategoria = (c: Categoria) => CATEGORIAS.find((x) => x.valor === c)?.rotulo ?? c;
export const rotuloTipo = (t: TipoRecurso) => TIPOS_RECURSO.find((x) => x.valor === t)?.rotulo ?? t;
