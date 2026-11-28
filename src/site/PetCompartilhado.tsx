import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Icone } from '../componentes/Icone';
import type { NomeIcone } from '../componentes/icones';
import { api } from '../api/cliente';
import type { components, paths } from '../api/esquema';
import './pet-compartilhado.css';

type Perfil = paths['/compartilhados/{token}']['get']['responses']['200']['content']['application/json'];
type Secao = NonNullable<Perfil['secoes']>[number];
type Item = components['schemas']['ItemCompartilhado'];

const TITULO: Record<Secao, string> = {
  vacinas: 'Vacinas',
  exames: 'Exames',
  medicamentos: 'Remédios',
  alergias: 'Alergias e restrições',
  rotinas: 'Rotinas do dia a dia',
  alimentacao: 'Alimentação',
  peso: 'Peso',
};
const ICONE: Record<Secao, NomeIcone> = {
  vacinas: 'needle',
  exames: 'file-document-outline',
  medicamentos: 'pill',
  alergias: 'alert-outline',
  rotinas: 'calendar-sync-outline',
  alimentacao: 'package-variant-closed',
  peso: 'scale-bathroom',
};
const STATUS_REMEDIO: Record<string, string> = { ATIVO: 'Em uso', FINALIZADO: 'Terminado', SUSPENSO: 'Suspenso' };
const TIPO_ALERGIA: Record<string, string> = {
  ALERGIA: 'Alergia',
  RESTRICAO_ALIMENTAR: 'Restrição alimentar',
  RESTRICAO_MEDICAMENTOSA: 'Restrição a remédio',
  OUTRA: 'Outra',
};
const GRAVIDADE: Record<string, string> = { LEVE: 'leve', MODERADA: 'moderada', GRAVE: 'grave' };

const dia = (iso?: string) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : '');
const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });

/** Uma linha de cada seção, com o que a API devolve para ela. */
function Linha({ secao, item }: { secao: Secao; item: Item }) {
  if (secao === 'vacinas') {
    return (
      <li>
        <strong>{item.nomeVacina}</strong>
        <span>
          Aplicada em {dia(item.dataAplicacao)}
          {item.responsavelAplicacao ? ` por ${item.responsavelAplicacao}` : ''}
          {item.dataProximaDose ? ` · próxima dose em ${dia(item.dataProximaDose)}` : ''}
        </span>
      </li>
    );
  }
  if (secao === 'exames') {
    return (
      <li>
        <strong>{item.tipoExame}</strong>
        <span>
          {dia(item.dataRealizacao)}
          {item.laboratorio ? ` · ${item.laboratorio}` : ''}
        </span>
        {item.resultado && <span className="compartilhado__resultado">{item.resultado}</span>}
      </li>
    );
  }
  if (secao === 'medicamentos') {
    return (
      <li>
        <strong>
          {item.medicamento} · {STATUS_REMEDIO[item.status ?? ''] ?? item.status}
        </strong>
        <span>
          {item.dosagem} ({item.viaAdministracao}), a cada {item.intervaloHoras} h · desde {dia(item.dataInicio)}
          {item.dataFim ? ` até ${dia(item.dataFim)}` : ''}
        </span>
      </li>
    );
  }
  // Ficha para quem cuida: rotinas, plano alimentar e peso.
  if (secao === 'rotinas') {
    return (
      <li>
        <strong>{item.titulo}</strong>
        <span>{item.regra}</span>
      </li>
    );
  }
  if (secao === 'alimentacao') {
    return (
      <li>
        <strong>{item.alimento}</strong>
        <span>
          {item.metaDiariaGramas} g por dia, em {item.refeicoesPorDia} {item.refeicoesPorDia === 1 ? 'refeição' : 'refeições'}
          {item.limiteDiarioGramas ? ` · no máximo ${item.limiteDiarioGramas} g` : ''}
        </span>
      </li>
    );
  }
  if (secao === 'peso') {
    return (
      <li>
        <strong>{item.pesoKg?.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg</strong>
        <span>em {dia(item.data)}</span>
      </li>
    );
  }
  return (
    <li className={item.gravidade === 'GRAVE' ? 'compartilhado__grave' : undefined}>
      <strong>
        {TIPO_ALERGIA[item.tipo ?? ''] ?? item.tipo} {GRAVIDADE[item.gravidade ?? ''] ?? ''}
      </strong>
      <span>{item.descricao}</span>
    </li>
  );
}

function SecaoCompartilhada({ token, secao }: { token: string; secao: Secao }) {
  const [itens, setItens] = useState<Item[] | null>(null);
  useEffect(() => {
    let ativo = true;
    void api.GET('/compartilhados/{token}/{secao}', { params: { path: { token, secao } } }).then(({ data }) => {
      if (ativo) setItens(data ?? []);
    });
    return () => {
      ativo = false;
    };
  }, [token, secao]);
  return (
    <section className="compartilhado__secao" aria-labelledby={`secao-${secao}`}>
      <h2 id={`secao-${secao}`}>
        <Icone nome={ICONE[secao]} /> {TITULO[secao]}
      </h2>
      {itens === null ? (
        <p role="status">Carregando…</p>
      ) : itens.length === 0 ? (
        <p className="compartilhado__vazio">Nada registrado.</p>
      ) : (
        <ul>
          {itens.map((item, i) => (
            <Linha key={i} secao={secao} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Perfil do pet compartilhado por link (UC-11, RN15): o que o tutor liberou, só para leitura e sem
 * conta, até a data de expiração. O link chega por e-mail ou pelo botão de enviar do app.
 */
export function PetCompartilhado() {
  const { token = '' } = useParams();
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined);

  useEffect(() => {
    let ativo = true;
    void api.GET('/compartilhados/{token}', { params: { path: { token } } }).then(({ data }) => {
      if (ativo) setPerfil(data ?? null);
    });
    return () => {
      ativo = false;
    };
  }, [token]);

  useEffect(() => {
    if (perfil?.pet?.nome) document.title = `${perfil.pet.nome} · perfil compartilhado · Jaguara`;
  }, [perfil]);

  if (perfil === undefined) {
    return (
      <p className="site-carregando" role="status">
        Carregando…
      </p>
    );
  }
  if (perfil === null) {
    return (
      <section className="site-secao">
        <div className="site-secao__conteudo site-vazio">
          <h1>Este link não vale mais</h1>
          <p>O compartilhamento expirou ou foi encerrado pelo tutor. Peça um link novo a quem enviou.</p>
        </div>
      </section>
    );
  }

  const pet = perfil.pet ?? {};
  const basico = perfil.escopos?.includes('PERFIL_BASICO');
  const descricao = [
    pet.especie,
    pet.raca,
    pet.sexo ? (pet.sexo === 'FEMEA' ? 'fêmea' : 'macho') : undefined,
    pet.castrado === undefined ? undefined : pet.castrado ? 'castrado' : 'não castrado',
    pet.idadeAnos === undefined ? undefined : pet.idadeAnos === 1 ? '1 ano' : `${pet.idadeAnos} anos`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="compartilhado">
      <header className="compartilhado__topo">
        <p className="compartilhado__chamada">
          <Icone nome="paw" /> Perfil compartilhado pelo tutor
        </p>
        <h1>{pet.nome}</h1>
        {basico && descricao && <p className="compartilhado__descricao">{descricao}</p>}
        {perfil.dataExpiracao && <p className="compartilhado__validade">Este link vale até {quando(perfil.dataExpiracao)}.</p>}
      </header>
      {perfil.recado && (
        <section className="compartilhado__recado" aria-label="Recado do tutor">
          <h2>
            <Icone nome="chat-outline" /> Recado do tutor
          </h2>
          <p>{perfil.recado}</p>
        </section>
      )}
      {(perfil.secoes ?? []).length === 0 ? (
        <p className="compartilhado__vazio">O tutor liberou só os dados básicos.</p>
      ) : (
        (perfil.secoes ?? []).map((s) => <SecaoCompartilhada key={s} token={token} secao={s} />)
      )}
      <p className="compartilhado__rodape">
        Só leitura. Para cuidar do pet com a família, use o app Jaguara.
      </p>
    </article>
  );
}
