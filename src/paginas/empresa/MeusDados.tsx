import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api/cliente';
import { Alerta, Botao, Campo, Cartao } from '../../componentes';
import { recarregarConta, useConta } from '../../sessao/useConta';
import { mensagemDoErro } from '../admin/erros';

/** Meus dados: quem está logado, com o nome e o telefone que a pessoa mesma muda. */
export function MeusDados() {
  const conta = useConta();
  if (!conta) return <p role="status">Carregando…</p>;
  return <FormularioMeusDados key={conta.id} conta={conta} />;
}

function FormularioMeusDados({ conta }: { conta: NonNullable<ReturnType<typeof useConta>> }) {
  const [nome, setNome] = useState(conta.nome);
  const [telefone, setTelefone] = useState(conta.telefone ?? '');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);
  const empresa = conta.tipo === 'EMPRESA';

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    const { error } = await api.PATCH('/conta', {
      body: { ...(empresa ? {} : { nome }), telefone },
    });
    setSalvando(false);
    if (error) {
      setAviso({ tipo: 'erro', titulo: 'Dados não salvos', mensagem: mensagemDoErro(error) });
      return;
    }
    await recarregarConta();
    setAviso({ tipo: 'sucesso', titulo: 'Dados salvos' });
  }

  return (
    <Cartao titulo="Meus dados" subtitulo={[conta.perfil, conta.cargo, conta.empresaNome].filter(Boolean).join(' · ')}>
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      <form className="admin__formulario" onSubmit={(e) => void salvar(e)} aria-label="Meus dados">
        <Campo
          rotulo={empresa ? 'Nome da empresa' : 'Nome'}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          disabled={empresa}
          ajuda={empresa ? 'O nome da empresa muda no perfil da empresa.' : undefined}
          required
        />
        <Campo rotulo="E-mail de acesso" value={conta.email} disabled ajuda="É o seu login; não muda aqui." />
        <Campo rotulo="Telefone" value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" />
        <div className="admin__acoes">
          <Botao type="submit" carregando={salvando}>
            Salvar meus dados
          </Botao>
        </div>
      </form>
    </Cartao>
  );
}
