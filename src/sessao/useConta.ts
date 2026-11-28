import { useEffect, useSyncExternalStore } from 'react';
import { api } from '../api/cliente';
import type { components } from '../api/esquema';
import { useUsuario } from './useUsuario';

type Conta = components['schemas']['MinhaConta'];

let atual: Conta | null = null;
let deQuem: string | null = null;
const ouvintes = new Set<() => void>();

function avisar(conta: Conta | null) {
  atual = conta;
  ouvintes.forEach((o) => o());
}

/** Busca de novo os dados da conta (depois de mudar o nome, por exemplo). */
export async function recarregarConta(): Promise<void> {
  // Sem rede, o topo só fica sem o nome; nada quebra.
  const { data } = await api.GET('/conta').catch(() => ({ data: undefined }));
  avisar(data ?? null);
}

/** Quem está logado: nome, e-mail, perfil e empresa. Busca uma vez por usuário. */
export function useConta(): Conta | null {
  const usuario = useUsuario();
  const id = usuario?.id ?? null;
  useEffect(() => {
    if (!id || deQuem === id) return;
    deQuem = id;
    void recarregarConta();
  }, [id]);
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    () => (id && deQuem === id ? atual : null),
  );
}
