export function erroConclusaoEntrega(conferencia: boolean | undefined, entregaStatus: boolean | undefined): string | null {
  if (entregaStatus) return "Este pedido já foi finalizado. Atualize a tela para ver a situação atual.";
  if (!conferencia) return "Este pedido ainda não está conferido. Atualize a tela e confira a situação.";
  return null;
}

export function erroConclusaoConferencia(conferencia: boolean | undefined, entregaStatus: boolean | undefined, pronto: boolean): string | null {
  if (conferencia || entregaStatus) return "Este pedido já foi conferido ou finalizado. Atualize a tela para ver a situação atual.";
  if (!pronto) return "Confirme o recolhimento e, quando necessário, a aplicação do patch antes da conferência.";
  return null;
}
