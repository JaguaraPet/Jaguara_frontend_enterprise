import { useLocation, useNavigate } from 'react-router';
import { Abas } from '../../componentes/Abas';

/**
 * Telas da Gestão que ficam juntas, em abas: cada aba continua com o próprio endereço (os links
 * antigos funcionam) e todas pedem a mesma permissão, então quem vê uma vê as outras.
 */
const GRUPOS = {
  equipe: {
    titulo: 'Equipe',
    abas: [
      { chave: '/funcionarios', rotulo: 'Pessoas' },
      { chave: '/perfis', rotulo: 'Perfis de acesso' },
      { chave: '/atividade', rotulo: 'Atividade' },
    ],
  },
  indicadores: {
    titulo: 'Indicadores',
    abas: [
      { chave: '/indicadores', rotulo: 'Painel' },
      { chave: '/relatorios', rotulo: 'Relatórios' },
    ],
  },
} as const;

export type Grupo = keyof typeof GRUPOS;

/** As abas do grupo, logo abaixo do título da tela; trocar de aba troca o endereço. */
export function AbasDoGrupo({ grupo }: { grupo: Grupo }) {
  const navegar = useNavigate();
  const caminho = useLocation().pathname;
  const { abas } = GRUPOS[grupo];
  const ativa = abas.find((a) => caminho === a.chave || caminho.startsWith(`${a.chave}/`))?.chave ?? abas[0].chave;
  return <Abas abas={abas} ativa={ativa} aoMudar={(destino) => navegar(destino)} rotulo={`Partes de ${GRUPOS[grupo].titulo}`} id={`grupo-${grupo}`} />;
}
