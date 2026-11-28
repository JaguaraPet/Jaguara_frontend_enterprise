import { useEffect, useState } from 'react';
import { api } from '../api/cliente';
import { useUsuario } from './useUsuario';

export type TipoEmpresa = 'CLINICA_VETERINARIA' | 'PET_SHOP' | 'HOTEL_PET' | 'CRECHE' | 'CASA_DE_CUIDADO';

/** Como cada tipo de estabelecimento é chamado nos textos ("o dia da clínica", "o dia do hotel"). */
export interface Termos {
  /** Com artigo: "a clínica", "o pet shop". */
  oEstabelecimento: string;
  /** "da clínica", "do pet shop". */
  doEstabelecimento: string;
  /** Sem artigo: "Clínica", "Pet shop". */
  nome: string;
}

const TERMOS: Record<TipoEmpresa, Termos> = {
  CLINICA_VETERINARIA: { oEstabelecimento: 'a clínica', doEstabelecimento: 'da clínica', nome: 'Clínica' },
  PET_SHOP: { oEstabelecimento: 'o pet shop', doEstabelecimento: 'do pet shop', nome: 'Pet shop' },
  HOTEL_PET: { oEstabelecimento: 'o hotel', doEstabelecimento: 'do hotel', nome: 'Hotel' },
  CRECHE: { oEstabelecimento: 'a creche', doEstabelecimento: 'da creche', nome: 'Creche' },
  CASA_DE_CUIDADO: { oEstabelecimento: 'a casa de cuidado', doEstabelecimento: 'da casa de cuidado', nome: 'Casa de cuidado' },
};

/** Termos neutros enquanto o tipo não chega (ou fora de uma empresa). */
export const TERMOS_NEUTROS: Termos = { oEstabelecimento: 'a empresa', doEstabelecimento: 'da empresa', nome: 'Empresa' };

export function termosDoTipo(tipo?: string | null): Termos {
  return (tipo && TERMOS[tipo as TipoEmpresa]) || TERMOS_NEUTROS;
}

const cache = new Map<string, Promise<TipoEmpresa | null>>();

/** Tipo da empresa da sessão (uma busca por empresa, guardada enquanto a página está aberta). */
export function useTipoEmpresa(): TipoEmpresa | null {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const [tipo, setTipo] = useState<TipoEmpresa | null>(null);
  useEffect(() => {
    if (!empresaId) return;
    let ativo = true;
    if (!cache.has(empresaId)) {
      cache.set(
        empresaId,
        api
          .GET('/empresas/{empresaId}', { params: { path: { empresaId } } })
          .then(({ data }) => (data?.tipo as TipoEmpresa | undefined) ?? null)
          .catch(() => null),
      );
    }
    void cache.get(empresaId)!.then((t) => {
      if (ativo) setTipo(t);
    });
    return () => {
      ativo = false;
    };
  }, [empresaId]);
  return tipo;
}

/** Os termos do tipo da empresa da sessão, para os textos da Enterprise. */
export function useTermos(): Termos {
  return termosDoTipo(useTipoEmpresa());
}
