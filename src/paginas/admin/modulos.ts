/** Nome de cada módulo de permissões como aparece para as pessoas. */
const NOMES: Record<string, string> = {
  acesso: 'Equipe e acesso',
  administracao: 'Administração',
  atendimento: 'Atendimento',
  comunicacao: 'Conversas',
  financeiro: 'Financeiro',
  notificacao: 'Notificações',
  pet: 'Pets',
  privacidade: 'Privacidade',
  relatorios: 'Relatórios',
  rotina: 'Rotina',
  saude: 'Saúde',
};

export function nomeDoModulo(modulo: string): string {
  return NOMES[modulo] ?? modulo.charAt(0).toUpperCase() + modulo.slice(1);
}
