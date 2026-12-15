"use client";

import { useState } from "react";
import { Pencil, Printer, Trash2 } from "lucide-react";
import { deleteDoc, doc, getFirestore } from "firebase/firestore";
import app from "../../firebase/config";
import type { Ficha } from "../lib/helpers";
import AtalhosConsulta from "./AtalhosConsulta";

export default function AcoesPedido({ ficha, mostrarValores = false }: { ficha: Ficha; mostrarValores?: boolean }) {
  const { id, cliente } = ficha;
  const [excluindo, setExcluindo] = useState(false);
  if (!id) return null;
  const estilo = "inline-flex h-9 w-8 items-center justify-center text-zinc-500 transition hover:text-blue-400 disabled:opacity-50";

  async function excluir() {
    if (excluindo || !id) return;
    if (!window.confirm(`Excluir o pedido de ${cliente || "cliente não informado"}? Ele será removido de todos os setores. Esta ação não pode ser desfeita.`)) return;
    setExcluindo(true);
    try { await deleteDoc(doc(getFirestore(app), "fichas", id)); }
    catch { window.alert("Não foi possível excluir o pedido. Tente novamente."); setExcluindo(false); }
  }

  return <div className="flex shrink-0 items-center gap-0.5">
    <AtalhosConsulta ficha={ficha} mostrarValores={mostrarValores} />
    <a href={`/comanda?id=${encodeURIComponent(id)}`} target="_blank" rel="noreferrer" title="Imprimir comanda" aria-label="Imprimir comanda" className={estilo}><Printer size={18} /></a>
    <a href={`/fichas?fichaId=${encodeURIComponent(id)}&editar=1`} title="Editar pedido" aria-label="Editar pedido" className={estilo}><Pencil size={18} /></a>
    <button type="button" onClick={excluir} disabled={excluindo} title="Excluir pedido" aria-label="Excluir pedido" className={`${estilo} hover:text-red-400`}><Trash2 size={18} /></button>
  </div>;
}
