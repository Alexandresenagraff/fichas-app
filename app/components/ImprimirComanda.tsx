"use client";

import { Printer } from "lucide-react";

export default function ImprimirComanda({ id, compacto = false }: { id?: string; compacto?: boolean }) {
  if (!id) return null;
  return <a href={`/comanda?id=${encodeURIComponent(id)}`} target="_blank" rel="noreferrer" className={`flex min-h-10 items-center justify-center gap-2 rounded-xl border border-sky-300/30 bg-sky-300/10 px-3 text-xs font-semibold text-sky-100 transition hover:bg-sky-300/20 ${compacto ? "" : "mt-2"}`}><Printer size={16} /> IMPRIMIR COMANDA</a>;
}
