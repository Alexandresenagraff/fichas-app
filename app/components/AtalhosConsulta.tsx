"use client";

import { useEffect, useRef, useState } from "react";
import { History, Info, X } from "lucide-react";
import type { Ficha } from "../lib/helpers";
import DetalhesComanda from "./DetalhesComanda";
import HistoricoPedido from "./HistoricoPedido";

export default function AtalhosConsulta({ ficha, mostrarValores = false }: { ficha: Ficha; mostrarValores?: boolean }) {
  const [painel, setPainel] = useState<"detalhes" | "historico" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const elemento = dialog.current;
    if (!elemento || !painel) return;
    elemento.showModal();
    return () => elemento.close();
  }, [painel]);

  const estilo = "inline-flex h-9 w-8 shrink-0 items-center justify-center text-zinc-500 transition hover:text-blue-400";
  return <>
    <div className="flex shrink-0 items-center gap-0.5">
      <button type="button" className={estilo} title="Detalhes da comanda" aria-label="Detalhes da comanda" onClick={() => setPainel("detalhes")}><Info size={18} /></button>
      <button type="button" className={estilo} title="Histórico do pedido" aria-label="Histórico do pedido" onClick={() => setPainel("historico")}><History size={18} /></button>
    </div>
    {painel && <dialog ref={dialog} onClose={() => setPainel(null)} className="m-auto max-h-[85dvh] w-[min(28rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-950 p-4 text-white shadow-xl backdrop:bg-black/70">
      <div className="mb-3 flex items-start justify-between gap-3"><p className="min-w-0 break-words text-sm font-bold">{ficha.cliente || "Pedido"}</p><button type="button" autoFocus onClick={() => setPainel(null)} className="shrink-0 p-1 text-zinc-400 hover:text-white" title="Fechar" aria-label="Fechar"><X size={20} /></button></div>
      {painel === "detalhes" && <p className="mb-3 text-xs font-bold uppercase text-zinc-400">Detalhes da comanda</p>}
      {painel === "detalhes" ? <DetalhesComanda valor={ficha.detalhesComanda} mostrarValores={mostrarValores} iniciarAberto /> : <HistoricoPedido ficha={ficha} iniciarAberto />}
    </dialog>}
  </>;
}
