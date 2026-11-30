"use client";

import { Printer } from "lucide-react";

export default function ImprimirComanda({ id }: { id?: string }) {
  if (!id) return null;
  return <a href={`/comanda/${encodeURIComponent(id)}`} target="_blank" rel="noreferrer" className="mt-2 flex min-h-10 items-center justify-center gap-2 rounded-xl border border-sky-300/30 bg-sky-300/10 px-3 text-xs font-semibold text-sky-100 transition hover:bg-sky-300/20"><Printer size={15} /> IMPRIMIR COMANDA</a>;
}
