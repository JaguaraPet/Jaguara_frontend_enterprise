import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Alerta } from './Alerta';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Dialogo } from './Dialogo';

interface Props {
  aberto: boolean;
  titulo: string;
  /** O que acontece ao confirmar (o aviso do que muda). */
  children?: ReactNode;
  confirmar: string;
  perigo?: boolean;
  /** Recebe o código; devolve a mensagem de erro, ou null quando deu certo. */
  aoConfirmar: (codigo: string) => Promise<string | null>;
  aoFechar: () => void;
}

/**
 * Confirmação na hora pela verificação em duas etapas: mexer em para onde vai o dinheiro pede o
 * código do aplicativo autenticador (ou um código de recuperação), mesmo com a sessão aberta.
 */
export function ConfirmacaoDoisFatores({ aberto, titulo, children, confirmar, perigo, aoConfirmar, aoFechar }: Props) {
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setCodigo('');
    setErro(null);
  }, [aberto]);

  async function enviar() {
    setEnviando(true);
    const problema = await aoConfirmar(codigo.replace(/\s/g, ''));
    setEnviando(false);
    if (problema) setErro(problema);
  }

  return (
    <Dialogo
      aberto={aberto}
      titulo={titulo}
      aoFechar={aoFechar}
      acoes={
        <>
          <Botao variante={perigo ? 'perigo' : 'primaria'} carregando={enviando} disabled={codigo.trim().length < 6} onClick={() => void enviar()}>
            {confirmar}
          </Botao>
          <Botao variante="texto" onClick={aoFechar}>
            Cancelar
          </Botao>
        </>
      }
    >
      {children}
      {erro && <Alerta tipo="erro" titulo={erro} />}
      <Campo
        rotulo="Código do aplicativo autenticador"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        ajuda="O código de 6 números do Google Authenticator (ou outro), ou um código de recuperação."
      />
    </Dialogo>
  );
}
