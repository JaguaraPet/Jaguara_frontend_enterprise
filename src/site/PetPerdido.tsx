import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Icone } from '../componentes/Icone';
import { api } from '../api/cliente';
import type { paths } from '../api/esquema';
import './pet-perdido.css';

type Aviso = paths['/publico/perdidos/{codigo}']['get']['responses']['200']['content']['application/json'];

const numero = (telefone: string) => telefone.replace(/\D/g, '');
const dia = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', timeZone: 'America/Sao_Paulo' });

/**
 * Página pública do pet perdido (jaguarapet.com.br/perdido/{código}): para compartilhar no
 * WhatsApp e imprimir como cartaz, com o QR Code que leva de volta a esta página.
 */
export function PetPerdido() {
  const { codigo = '' } = useParams();
  const [aviso, setAviso] = useState<Aviso | null | undefined>(undefined);
  const [qr, setQr] = useState('');

  useEffect(() => {
    let ativo = true;
    void api.GET('/publico/perdidos/{codigo}', { params: { path: { codigo } } }).then(({ data }) => {
      if (ativo) setAviso(data ?? null);
    });
    QRCode.toDataURL(window.location.href, { margin: 1, width: 240 })
      .then((url) => {
        if (ativo) setQr(url);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [codigo]);

  useEffect(() => {
    if (aviso) document.title = `${aviso.nome} está perdido · Jaguara`;
  }, [aviso]);

  if (aviso === undefined) {
    return (
      <p className="site-carregando" role="status">
        Carregando…
      </p>
    );
  }
  if (aviso === null) {
    return (
      <section className="site-secao">
        <div className="site-secao__conteudo site-vazio">
          <h1>Este aviso não está mais ativo</h1>
          <p>O pet pode já ter sido encontrado. Obrigado por ajudar!</p>
        </div>
      </section>
    );
  }

  const zap = `https://wa.me/55${numero(aviso.telefone)}?text=${encodeURIComponent(`Oi! Vi o aviso de ${aviso.nome} no Jaguara.`)}`;
  const descricao = [aviso.especie, aviso.raca, aviso.sexo === 'FEMEA' ? 'fêmea' : 'macho', aviso.cor].filter(Boolean).join(' · ');

  return (
    <article className="perdido">
      <header className="perdido__topo">
        <p className="perdido__chamada">{aviso.sexo === 'FEMEA' ? 'Procura-se: ela se perdeu' : 'Procura-se: ele se perdeu'}</p>
        <h1>{aviso.nome}</h1>
        <p className="perdido__descricao">{descricao}</p>
      </header>
      <div className="perdido__corpo">
        {aviso.fotoUrl ? (
          <img className="perdido__foto" src={aviso.fotoUrl} alt={`Foto de ${aviso.nome}`} />
        ) : (
          <div className="perdido__foto perdido__foto--vazia" aria-hidden="true">
            <Icone nome="paw" />
          </div>
        )}
        <dl className="perdido__dados">
          <div>
            <dt>Visto pela última vez</dt>
            <dd>
              {aviso.local}, em {dia(aviso.desde)}
            </dd>
          </div>
          {aviso.mensagem && (
            <div>
              <dt>Como reconhecer</dt>
              <dd>{aviso.mensagem}</dd>
            </div>
          )}
          <div>
            <dt>Viu? Ligue ou mande mensagem</dt>
            <dd className="perdido__telefone">
              <a href={`tel:+55${numero(aviso.telefone)}`}>{aviso.telefone}</a>
            </dd>
          </div>
        </dl>
      </div>
      <div className="perdido__acoes">
        <a className="site-botao site-botao--whats" href={zap} target="_blank" rel="noreferrer">
          Avisar pelo WhatsApp
        </a>
        <button type="button" className="site-botao site-botao--contorno" onClick={() => window.print()}>
          Imprimir cartaz
        </button>
      </div>
      {qr && (
        <div className="perdido__qr">
          <img src={qr} alt="QR Code desta página" width={160} height={160} />
          <p>Aponte a câmera para ver o aviso atualizado</p>
        </div>
      )}
    </article>
  );
}
