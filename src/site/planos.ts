import { useEffect, useState } from 'react';
import { api } from '../api/cliente';

/** Os planos do Enterprise com o preço padrão; o site troca pelo preço atual que a administração definiu. */
export const PLANOS = [
  { plano: 'ESSENCIAL', nome: 'Essencial', limite: 3, usuarios: 'até 3 usuários', preco: 59, destaque: false, para: 'Para quem atende sozinho ou com uma pequena equipe.' },
  { plano: 'EQUIPE', nome: 'Equipe', limite: 10, usuarios: 'até 10 usuários', preco: 119, destaque: true, para: 'Para pet shops e clínicas com vários profissionais.' },
  { plano: 'CLINICA', nome: 'Clínica', limite: 30, usuarios: 'até 30 usuários', preco: 229, destaque: false, para: 'Para clínicas e hospitais com equipe grande.' },
];

/** Preço padrão do PANTERA (assistente virtual do app do tutor). */
const PANTERA = 14.9;

/** "59" ou "59,90": sem centavos quando o preço é redondo. */
export const precoDoSite = (v: number) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });

/** "19,67": o preço do plano dividido pelos usuários, sempre com centavos. */
export const precoPorUsuario = (preco: number, usuarios: number) =>
  (preco / usuarios).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Planos e PANTERA com o preço atual (GET /precos-plataforma); sem resposta, ficam os de padrão. */
export function usePrecosAtuais() {
  const [precos, setPrecos] = useState({ planos: PLANOS, pantera: PANTERA });
  useEffect(() => {
    let ativo = true;
    void api.GET('/precos-plataforma').then(({ data }) => {
      if (!ativo || !data) return;
      setPrecos({
        planos: PLANOS.map((p) => ({ ...p, preco: data.planos.find((x) => x.plano === p.plano)?.precoMensal ?? p.preco })),
        pantera: data.pantera ?? PANTERA,
      });
    });
    return () => {
      ativo = false;
    };
  }, []);
  return precos;
}
