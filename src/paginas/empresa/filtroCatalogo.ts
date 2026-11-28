/** Busca e filtros de uma aba; cada aba guarda os seus ao trocar de aba. */
export interface FiltroCatalogo {
  busca: string;
  /** Categoria do serviço ou do produto, tipo da sala, ou o serviço que o plano cobre. */
  grupo: string;
  situacao: '' | 'ativos' | 'inativos' | 'esgotados' | 'baixo';
}
export const SEM_FILTRO: FiltroCatalogo = { busca: '', grupo: '', situacao: '' };

export const contem = (texto: string | null | undefined, termo: string) => !termo || (texto ?? '').toLowerCase().includes(termo);
export const naSituacao = (ativo: boolean | undefined, situacao: FiltroCatalogo['situacao']) =>
  situacao === 'ativos' ? ativo !== false : situacao === 'inativos' ? ativo === false : true;
