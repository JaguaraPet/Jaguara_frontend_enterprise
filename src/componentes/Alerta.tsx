import { Icone } from './Icone';
import type { NomeIcone } from './icones';

type Tipo = 'sucesso' | 'alerta' | 'erro' | 'info';

interface Props {
  tipo: Tipo;
  titulo: string;
  mensagem?: string;
}

const visual: Record<Tipo, { icone: NomeIcone; rotulo: string }> = {
  sucesso: { icone: 'check', rotulo: 'Sucesso' },
  alerta: { icone: 'exclamation', rotulo: 'Atenção' },
  erro: { icone: 'close', rotulo: 'Erro' },
  info: { icone: 'information-variant', rotulo: 'Informação' },
};

/**
 * Alerta com cor, ícone e texto: a cor nunca é o único indicador (UX-02, seção 6).
 * Erros e alertas usam role="alert"; os demais, role="status".
 */
export function Alerta({ tipo, titulo, mensagem }: Props) {
  const v = visual[tipo];
  return (
    <div className={`alerta alerta--${tipo}`} role={tipo === 'erro' || tipo === 'alerta' ? 'alert' : 'status'}>
      <span className="alerta__icone" aria-hidden="true">
        <Icone nome={v.icone} tamanho={16} />
      </span>
      <div>
        <p className="alerta__titulo">
          <span className="visualmente-oculto">{v.rotulo}: </span>
          {titulo}
        </p>
        {mensagem && <p className="alerta__mensagem">{mensagem}</p>}
      </div>
    </div>
  );
}
