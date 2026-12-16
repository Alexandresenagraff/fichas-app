type ItemComId = { id: string };

// Aguarda todas as consultas antes de apresentar um resultado completo.
export function combinarResultadosCliente<T extends ItemComId>(grupos: Array<T[] | null>): T[] | null {
  if (grupos.some((grupo) => grupo === null)) return null;
  const encontrados = new Map<string, T>();
  for (const grupo of grupos) {
    for (const item of grupo || []) encontrados.set(item.id, item);
  }
  return [...encontrados.values()].sort((a, b) => a.id.localeCompare(b.id));
}
