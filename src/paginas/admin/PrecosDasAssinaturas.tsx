import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import type { components } from '../../api/esquema';
import { Alerta, Botao, Campo, Cartao, ConfirmacaoDoisFatores } from '../../componentes';
import { mensagemDoErro } from './erros';

type Precos = components['schemas']['PrecosPlataforma'];
type Chave = 'pantera' | 'essencial' | 'equipe' | 'clinica';

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
/** "14.9" → "14,90", para o campo mostrar como a pessoa escreve. */
const paraCampo = (v: number) => v.toFixed(2).replace('.', ',');
/** "14,90", "1.200,00" ou "14.9" → número; vazio ou inválido → NaN. */
export const doCampo = (t: string) => {
  const limpo = t.trim().replace(/^R\$\s*/, '');
  if (!limpo) return NaN;
  return Number(limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo);
};

function valoresDe(p: Precos): Record<Chave, string> {
  const plano = (c: string) => p.planos.find((x) => x.plano === c)?.precoMensal ?? 0;
  return {
    pantera: paraCampo(p.pantera),
    essencial: paraCampo(plano('ESSENCIAL')),
    equipe: paraCampo(plano('EQUIPE')),
    clinica: paraCampo(plano('CLINICA')),
  };
}

/**
 * Preços das assinaturas do Jaguara (PANTERA e planos do Enterprise), mudados pela
 * administração com o código da verificação em duas etapas. Valem para as próximas cobranças;
 * a renovação automática já autorizada segue no valor dela.
 */
export function PrecosDasAssinaturas({ aoSalvar }: { aoSalvar?: () => void }) {
  const [atuais, setAtuais] = useState<Precos | null>(null);
  const [form, setForm] = useState<Record<Chave, string> | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; titulo: string; mensagem?: string } | null>(null);

  useEffect(() => {
    void api.GET('/admin/precos-plataforma').then(({ data, error }) => {
      if (error) setAviso({ tipo: 'erro', titulo: 'Não foi possível abrir os preços', mensagem: mensagemDoErro(error) });
      // Só mostra o formulário com os preços de verdade (uma resposta diferente não quebra a página).
      else if (data && typeof data.pantera === 'number' && Array.isArray(data.planos)) {
        setAtuais(data);
        setForm(valoresDe(data));
      }
    });
  }, []);

  if (!atuais || !form) return aviso ? <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} /> : null;

  const anteriores = valoresDe(atuais);
  const campos: { chave: Chave; rotulo: string; ajuda: string }[] = [
    { chave: 'pantera', rotulo: 'PANTERA (tutor)', ajuda: 'Por mês, no app.' },
    ...atuais.planos.map((p) => ({
      chave: p.plano.toLowerCase() as Chave,
      rotulo: `Enterprise ${p.nome}`,
      ajuda: `Até ${p.usuarios} usuários, por mês.`,
    })),
  ];
  const mudados = campos.filter((c) => doCampo(form[c.chave]) !== doCampo(anteriores[c.chave]));
  const invalido = campos.find((c) => {
    const v = doCampo(form[c.chave]);
    return !Number.isFinite(v) || v < 1 || v > 10000;
  });

  async function salvar(codigo: string): Promise<string | null> {
    const { data, error } = await api.PUT('/admin/precos-plataforma', {
      params: { header: { 'x-codigo-2fa': codigo } },
      body: Object.fromEntries(mudados.map((c) => [c.chave, doCampo(form![c.chave])])),
    });
    if (error || !data) return mensagemDoErro(error);
    setConfirmar(false);
    setAtuais(data);
    setForm(valoresDe(data));
    setAviso({ tipo: 'sucesso', titulo: 'Preços salvos', mensagem: 'Valem para as próximas cobranças em até um minuto.' });
    aoSalvar?.();
    return null;
  }

  return (
    <Cartao titulo="Preços das assinaturas" subtitulo="O que o Jaguara cobra por mês. O site, o app e o Enterprise mostram o preço novo.">
      {aviso && <Alerta tipo={aviso.tipo} titulo={aviso.titulo} mensagem={aviso.mensagem} />}
      <form
        className="precos-plataforma"
        aria-label="Preços das assinaturas"
        onSubmit={(e) => {
          e.preventDefault();
          if (mudados.length > 0 && !invalido) setConfirmar(true);
        }}
      >
        {campos.map((c) => (
          <Campo
            key={c.chave}
            rotulo={`${c.rotulo} (R$)`}
            inputMode="decimal"
            value={form[c.chave]}
            onChange={(e) => setForm({ ...form, [c.chave]: e.target.value })}
            ajuda={c.ajuda}
            erro={invalido?.chave === c.chave ? 'Informe um preço entre R$ 1 e R$ 10.000.' : undefined}
          />
        ))}
        <div className="precos-plataforma__acoes">
          <Botao type="submit" disabled={mudados.length === 0 || !!invalido}>
            Salvar preços
          </Botao>
          {atuais.atualizadoEm && (
            <span className="campo__ajuda">Última mudança em {new Date(atuais.atualizadoEm).toLocaleString('pt-BR')}</span>
          )}
        </div>
      </form>
      <ConfirmacaoDoisFatores
        aberto={confirmar}
        titulo="Mudar os preços das assinaturas?"
        confirmar="Salvar preços"
        aoConfirmar={salvar}
        aoFechar={() => setConfirmar(false)}
      >
        <ul>
          {mudados.map((c) => (
            <li key={c.chave}>
              {c.rotulo}: {reais(doCampo(anteriores[c.chave]))} → <strong>{reais(doCampo(form[c.chave]))}</strong>
            </li>
          ))}
        </ul>
        <p>Vale para as próximas cobranças e assinaturas. Quem já tem renovação automática segue no valor que autorizou.</p>
      </ConfirmacaoDoisFatores>
    </Cartao>
  );
}
