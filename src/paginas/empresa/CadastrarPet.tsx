import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { SEM_RECARREGAR } from '../../layout/EmJanela';
import { Alerta, Icone } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { NovoPetCliente } from './NovoPetCliente';

/** De onde a tela foi aberta: volta para lá levando o rascunho (ex.: o novo agendamento, UC-39 FA7). */
interface Origem {
  voltar?: string;
  rotuloVoltar?: string;
  rascunho?: unknown;
}

/**
 * Cadastrar pet de cliente sem o app (UC-21) numa tela própria, aberta pelo botão da lista de Pets
 * ou pelo novo agendamento, que recebe de volta o que já tinha sido preenchido.
 */
export function CadastrarPet() {
  const usuario = useUsuario();
  const navegar = useNavigate();
  const origem = (useLocation().state as Origem | null) ?? {};
  const voltar = origem.voltar ?? '/pets';
  const [erro, setErro] = useState<string | null>(null);

  return (
    <div className="pagina pagina--formulario">
      <p>
        <Link className="botao-link botao-link--discreto" to={voltar} state={{ rascunho: origem.rascunho, ...SEM_RECARREGAR }}>
          <Icone nome="arrow-left" tamanho={18} />
          {origem.rotuloVoltar ?? 'Voltar para os pets'}
        </Link>
      </p>
      <h1>Cadastrar pet</h1>
      {erro && <Alerta tipo="erro" titulo={`Pet não cadastrado: ${erro}`} />}
      <NovoPetCliente
        empresaId={usuario?.empresaId ?? ''}
        aoCancelar={() => void navegar(voltar, { state: { rascunho: origem.rascunho, ...SEM_RECARREGAR } })}
        aoErro={setErro}
        aoCadastrar={(mensagem) => void navegar(voltar, { state: { aviso: mensagem, rascunho: origem.rascunho } })}
      />
    </div>
  );
}
