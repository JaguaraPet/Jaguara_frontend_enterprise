import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Alerta, Icone } from '../../componentes';
import { useUsuario } from '../../sessao/useUsuario';
import { NovoPetCliente } from './NovoPetCliente';

/** Cadastrar pet de cliente sem o app (UC-21) numa tela própria, aberta pelo botão da lista de Pets. */
export function CadastrarPet() {
  const usuario = useUsuario();
  const navegar = useNavigate();
  const [erro, setErro] = useState<string | null>(null);

  return (
    <div className="pagina pagina--formulario">
      <p>
        <Link className="botao-link botao-link--discreto" to="/pets">
          <Icone nome="arrow-left" tamanho={18} />
          Voltar para os pets
        </Link>
      </p>
      <h1>Cadastrar pet</h1>
      {erro && <Alerta tipo="erro" titulo={`Pet não cadastrado: ${erro}`} />}
      <NovoPetCliente
        empresaId={usuario?.empresaId ?? ''}
        aoCancelar={() => void navegar('/pets')}
        aoErro={setErro}
        aoCadastrar={(mensagem) => void navegar('/pets', { state: { aviso: mensagem } })}
      />
    </div>
  );
}
