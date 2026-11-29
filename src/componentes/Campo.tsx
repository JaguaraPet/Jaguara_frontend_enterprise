import { useId, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { Icone } from './Icone';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string;
  erro?: string;
  ajuda?: string;
}

/**
 * Campo com rótulo sempre visível (UX-02, seção 6). Erro e ajuda ficam ligados ao campo
 * por aria-describedby; o erro é anunciado pelo leitor de tela.
 */
export function Campo({ rotulo, erro, ajuda, id, type, ...props }: Props) {
  const gerado = useId();
  // Campo de busca (pelo tipo ou pelo rótulo "Buscar..."): lupa dentro do campo, em todo o sistema.
  const busca = type === 'search' || /^buscar\b/i.test(rotulo);
  const idCampo = id ?? gerado;
  const idDescricao = erro || ajuda ? `${idCampo}-descricao` : undefined;
  // Senha: o olho mostra o que foi digitado, para conferir antes de enviar.
  const senha = type === 'password';
  const [verSenha, setVerSenha] = useState(false);
  return (
    <div className="campo">
      <label className="campo__rotulo" htmlFor={idCampo}>
        {rotulo}
      </label>
      {busca ? (
        <span className="campo__busca">
          <Icone nome="magnify" tamanho={20} className="campo__lupa" />
          <input
            id={idCampo}
            type="search"
            className="campo__entrada"
            aria-invalid={erro ? true : undefined}
            aria-describedby={idDescricao}
            {...props}
          />
        </span>
      ) : senha ? (
        <span className="campo__senha">
          <input
            id={idCampo}
            type={verSenha ? 'text' : 'password'}
            className="campo__entrada"
            aria-invalid={erro ? true : undefined}
            aria-describedby={idDescricao}
            {...props}
          />
          <button
            type="button"
            className="campo__olho"
            aria-label={verSenha ? 'Esconder a senha' : 'Mostrar a senha'}
            aria-pressed={verSenha}
            aria-controls={idCampo}
            onClick={() => setVerSenha((v) => !v)}
          >
            <Icone nome={verSenha ? 'eye-off-outline' : 'eye-outline'} tamanho={20} />
          </button>
        </span>
      ) : (
        <input
          id={idCampo}
          type={type}
          className="campo__entrada"
          aria-invalid={erro ? true : undefined}
          aria-describedby={idDescricao}
          {...props}
        />
      )}
      {erro ? (
        <p id={idDescricao} className="campo__erro" role="alert">
          {erro}
        </p>
      ) : ajuda ? (
        <p id={idDescricao} className="campo__ajuda">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}
