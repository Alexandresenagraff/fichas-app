import { etapaDaFicha, type Ficha } from "./helpers";

export type DestinoUrgencia =
  | { setor: "designer" | "vendedor" | "costura"; nome: string }
  | { setor: "impressao" | "prensa" | "corte" | "envio-costura" | "patch" | "conferencia" };

function normalizar(nome?: string) {
  return (nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
}

export function destinoUrgencia(ficha: Ficha): DestinoUrgencia | null {
  if (!ficha.urgenciaExtrema || !ficha.venda || ficha.conferencia || ficha.entregaStatus) return null;
  const etapa = etapaDaFicha(ficha);
  if (etapa === "arteParaCriar" || etapa === "alteracaoSolicitada" || etapa === "exportacao") return { setor: "designer", nome: normalizar(ficha.designer) };
  if (etapa === "aguardandoAprovacao") return { setor: "vendedor", nome: normalizar(ficha.vendedor) };
  if (etapa === "impressao" || etapa === "prensa" || etapa === "corte") return { setor: etapa };
  if (etapa === "conferencia") return { setor: "conferencia" };
  if (etapa === "patch") return { setor: "patch" };
  if (etapa === "costura") {
    if ((!ficha.costureiroPaulo && !ficha.costureiroCelina) || (ficha.controleTransporteCostura === true && !ficha.costura)) return { setor: "envio-costura" };
    return { setor: "costura", nome: ficha.costureiroCelina ? "CELINA" : "PAULO" };
  }
  return null;
}

export function urgenciaPertenceAoAmbiente(ficha: Ficha, pathname: string, nomeDesigner: string, nomeVendedor: string, nomeCostureiro: string): boolean {
  const destino = destinoUrgencia(ficha);
  if (!destino) return false;
  if (pathname === "/arte") return destino.setor === "designer" && Boolean(nomeDesigner) && destino.nome === normalizar(nomeDesigner);
  if (pathname === "/comercial") return destino.setor === "vendedor" && Boolean(nomeVendedor) && destino.nome === normalizar(nomeVendedor);
  if (pathname === "/costura") return destino.setor === "costura" && Boolean(nomeCostureiro) && destino.nome === normalizar(nomeCostureiro);
  return pathname === `/${destino.setor}`;
}
