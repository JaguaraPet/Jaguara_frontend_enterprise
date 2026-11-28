/** Envia o arquivo direto ao armazenamento pela URL assinada; devolve se deu certo. */
export async function enviarArquivo(url: string, arquivo: File): Promise<boolean> {
  try {
    const r = await fetch(url, {
      method: 'PUT',
      body: arquivo,
      headers: { 'Content-Type': arquivo.type || 'application/octet-stream' },
    });
    return r.ok;
  } catch {
    return false;
  }
}
