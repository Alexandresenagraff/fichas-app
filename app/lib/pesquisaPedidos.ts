export function normalizarPesquisa(valor?: string): string {
  return (valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function correspondePesquisa(termo: string, ...campos: (string | undefined)[]): boolean {
  const busca = normalizarPesquisa(termo);
  return !busca || campos.some((campo) => normalizarPesquisa(campo).includes(busca));
}

// Enquanto se digita, a busca deixa de depender da etapa selecionada.
export function listaDurantePesquisa<T>(termo: string, resultados: T[], listaSelecionada: T[]): T[] {
  return normalizarPesquisa(termo) ? resultados : listaSelecionada;
}
