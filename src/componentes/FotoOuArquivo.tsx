import { useEffect, useId, useRef, useState } from 'react';
import { Botao } from './Botao';
import { Icone } from './Icone';

interface Props {
  rotulo: string;
  /** Tipos aceitos ao escolher um arquivo (a foto da câmera sai em JPG). */
  aceitos: string[];
  arquivo: File | null;
  aoMudar: (arquivo: File | null) => void;
}

/** No celular, o "Usar a câmera" abre a câmera do aparelho; no computador, a webcam. */
const telaDeToque = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

/**
 * Comprovante por foto na hora ou arquivo: "Usar a câmera" abre a câmera (a do celular ou a webcam
 * do computador) e "Escolher arquivo" pega uma foto ou PDF já salvo. Mostra o que foi escolhido,
 * com a miniatura da foto, e deixa trocar ou tirar.
 */
export function FotoOuArquivo({ rotulo, aceitos, arquivo, aoMudar }: Props) {
  const id = useId();
  const entradaArquivo = useRef<HTMLInputElement>(null);
  const entradaCamera = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [fluxo, setFluxo] = useState<MediaStream | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [miniatura, setMiniatura] = useState<string | null>(null);

  // Miniatura da foto escolhida; PDF mostra só o nome.
  useEffect(() => {
    if (!arquivo || !arquivo.type.startsWith('image/') || typeof URL.createObjectURL !== 'function') {
      setMiniatura(null);
      return;
    }
    const url = URL.createObjectURL(arquivo);
    setMiniatura(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  // A câmera desliga ao fechar a janela ou ao capturar.
  useEffect(() => {
    if (fluxo && video.current) {
      video.current.srcObject = fluxo;
      void video.current.play().catch(() => undefined);
    }
    return () => fluxo?.getTracks().forEach((t) => t.stop());
  }, [fluxo]);

  async function tirarFoto() {
    setAviso(null);
    if (telaDeToque() || !navigator.mediaDevices?.getUserMedia) {
      entradaCamera.current?.click();
      return;
    }
    try {
      setFluxo(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }));
    } catch {
      setAviso('Não foi possível abrir a câmera. Libere o acesso no navegador ou escolha um arquivo.');
    }
  }

  function capturar() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const tela = document.createElement('canvas');
    tela.width = v.videoWidth;
    tela.height = v.videoHeight;
    tela.getContext('2d')?.drawImage(v, 0, 0);
    tela.toBlob(
      (blob) => {
        if (blob) aoMudar(new File([blob], `comprovante-${Date.now()}.jpg`, { type: 'image/jpeg' }));
        setFluxo(null);
      },
      'image/jpeg',
      0.85,
    );
  }

  return (
    <div className="foto-arquivo" role="group" aria-labelledby={`${id}-rotulo`}>
      <span className="foto-arquivo__rotulo" id={`${id}-rotulo`}>
        {rotulo}
      </span>

      {fluxo ? (
        <div className="foto-arquivo__camera">
          <video ref={video} muted playsInline aria-label="Imagem da câmera" />
          <div className="foto-arquivo__acoes">
            <Botao icone="camera-outline" onClick={capturar}>
              Capturar
            </Botao>
            <Botao variante="texto" onClick={() => setFluxo(null)}>
              Cancelar
            </Botao>
          </div>
        </div>
      ) : arquivo ? (
        <div className="foto-arquivo__escolhido">
          {miniatura ? (
            <img src={miniatura} alt="Comprovante escolhido" />
          ) : (
            <span className="foto-arquivo__pdf" aria-hidden="true">
              <Icone nome="file-document-outline" tamanho={24} />
            </span>
          )}
          <span className="foto-arquivo__nome">{arquivo.name}</span>
          <Botao variante="texto" icone="close" onClick={() => aoMudar(null)}>
            Tirar
          </Botao>
        </div>
      ) : (
        <div className="foto-arquivo__acoes">
          <Botao variante="secundaria" icone="camera-outline" onClick={() => void tirarFoto()}>
            Usar a câmera
          </Botao>
          <Botao variante="texto" icone="paperclip" onClick={() => entradaArquivo.current?.click()}>
            Escolher arquivo
          </Botao>
        </div>
      )}
      {aviso && (
        <p className="foto-arquivo__aviso" role="alert">
          {aviso}
        </p>
      )}

      <input
        ref={entradaArquivo}
        type="file"
        hidden
        accept={aceitos.join(',')}
        aria-label={`${rotulo}: escolher arquivo`}
        onChange={(e) => {
          aoMudar(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      <input
        ref={entradaCamera}
        type="file"
        hidden
        accept="image/*"
        capture="environment"
        aria-label={`${rotulo}: foto pela câmera`}
        onChange={(e) => {
          aoMudar(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
    </div>
  );
}
