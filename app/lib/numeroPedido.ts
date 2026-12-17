/** Usa o mês e o ano da data do pedido, sem depender do fuso horário. */
export function periodoDoPedido(data: string): { contador: string; sufixo: string } {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!partes || Number(partes[2]) < 1 || Number(partes[2]) > 12) {
    throw new Error("Data do pedido inválida.");
  }
  const [, ano, mes] = partes;
  return { contador: `${ano}${mes}`, sufixo: `${mes}${ano.slice(-2)}` };
}

export function formatarNumeroPedido(sequencia: number, sufixo: string): string {
  if (!Number.isSafeInteger(sequencia) || sequencia < 1 || !/^\d{4}$/.test(sufixo)) {
    throw new Error("Não foi possível gerar um número válido para o pedido.");
  }
  return `${String(sequencia).padStart(3, "0")}${sufixo}`;
}
