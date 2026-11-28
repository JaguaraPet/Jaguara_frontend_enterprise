import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Botao, Cartao } from '../../componentes';

interface Props {
  cliente: string;
  empresa: string;
  link: string;
  dataHora: string;
}

/**
 * Comprovante do consentimento presencial (UC-21 passo 9): o cliente leva o código QR que abre a
 * revogação, sem precisar de conta. Imprime só o cartão.
 */
export function ComprovanteConsentimento({ cliente, empresa, link, dataHora }: Props) {
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    QRCode.toDataURL(link, { margin: 1, width: 200 })
      .then((url) => {
        if (ativo) setQr(url);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [link]);

  return (
    <Cartao titulo="Comprovante de consentimento" subtitulo="Entregue ao cliente impresso ou mostre o código para ele fotografar.">
      <div className="comprovante" id="comprovante">
        {qr ? <img className="comprovante__qr" src={qr} alt="Código QR para revogar o consentimento" /> : <span className="comprovante__qr" />}
        <div>
          <p>
            <strong>{cliente}</strong> concordou com o termo de consentimento de <strong>{empresa}</strong> em {dataHora}.
          </p>
          <p>Para revogar quando quiser, sem precisar de conta, aponte a câmera para o código ou abra:</p>
          <p className="comprovante__link">{link}</p>
        </div>
      </div>
      <Botao variante="secundaria" onClick={() => window.print()}>
        Imprimir o comprovante
      </Botao>
    </Cartao>
  );
}
