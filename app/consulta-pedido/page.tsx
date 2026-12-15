"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { doc, getFirestore, onSnapshot } from "firebase/firestore";
import app from "../../firebase/config";
import DetalhesComanda from "../components/DetalhesComanda";
import { ETAPAS, etapaDaFicha, precisaPatch, type Ficha } from "../lib/helpers";

const formatarData = (valor?: string) => /^\d{4}-\d{2}-\d{2}$/.test(valor || "") ? valor!.split("-").reverse().join("/") : "Não informada";

function ConsultaPedido() {
  const id = useSearchParams().get("id") || "";
  const [resultado, setResultado] = useState<{ id: string; ficha: Ficha | null; erro?: boolean } | null>(null);

  useEffect(() => {
    if (!id || id.includes("/") || id === "." || id === "..") return;
    try {
      return onSnapshot(doc(getFirestore(app), "fichas", id), (snapshot) => {
        setResultado({ id, ficha: snapshot.exists() ? { ...snapshot.data() as Ficha, id: snapshot.id } : null });
      }, () => setResultado({ id, ficha: null, erro: true }));
    } catch {
      return;
    }
  }, [id]);

  if (!id || id.includes("/") || id === "." || id === "..") return <p className="p-6 text-zinc-300">Pedido não informado ou link inválido.</p>;
  if (!resultado || resultado.id !== id) return <p className="p-6 text-zinc-300">Carregando pedido...</p>;
  if (!resultado.ficha) return <p className="p-6 text-zinc-300">{resultado.erro ? "Não foi possível carregar o pedido. Tente novamente." : "Pedido não encontrado."}</p>;

  const ficha = resultado.ficha;
  const etapa = etapaDaFicha(ficha);
  const situacao = ficha.entregaStatus ? "ENTREGUE" : ETAPAS.find((item) => item.id === etapa)?.label || "NÃO INFORMADA";
  const etapas = [
    { nome: "Venda realizada", concluida: ficha.venda },
    { nome: "Arte concluída", concluida: ficha.arte },
    { nome: "Arte aprovada", concluida: ficha.arteAprovada },
    { nome: "Exportação", concluida: ficha.exportacao },
    { nome: "Impressão", concluida: ficha.impressao },
    { nome: "Prensagem", concluida: ficha.prensa },
    ...(ficha.destinoCostura === "paulo" ? [] : [{ nome: "Corte", concluida: ficha.corte }]),
    { nome: "Costura concluída", concluida: ficha.costuraConcluida },
    ...(precisaPatch(ficha) ? [{ nome: "Patch aplicado", concluida: ficha.patchAplicado }] : []),
    { nome: "Conferência", concluida: ficha.conferencia },
    { nome: "Entrega", concluida: ficha.entregaStatus },
  ];
  let linkFicha: string | null = null;
  try {
    const url = new URL(ficha.pdfLink || "");
    if (url.protocol === "https:" || url.protocol === "http:") linkFicha = url.href;
  } catch { /* Ficha sem link válido. */ }

  return <main className="min-h-screen bg-zinc-950 px-4 py-8 text-white">
    <div className="mx-auto max-w-lg space-y-4">
      <header><p className="text-xs font-bold tracking-[0.2em] text-blue-300">SENAGRAFF</p><h1 className="mt-1 text-2xl font-bold">Consulta do pedido</h1></header>
      <section className="space-y-3 rounded-2xl bg-zinc-900 p-4">
        <h2 className="break-words text-xl font-bold">{ficha.cliente || "Cliente não informado"}</h2>
        <div className="grid grid-cols-2 gap-3 text-sm"><p><span className="block text-zinc-400">Entrega prevista</span><strong>{formatarData(ficha.entrega)}</strong></p><p><span className="block text-zinc-400">Vendedor</span>{ficha.vendedor || "Não informado"}</p><p><span className="block text-zinc-400">Designer</span>{ficha.designer || "Não informado"}</p></div>
        <p className="rounded-xl bg-blue-950/60 px-3 py-2 text-sm text-blue-100">Situação atual: <strong>{situacao}</strong></p>
        {ficha.observacao && <p className="whitespace-pre-wrap break-words text-sm"><span className="text-zinc-400">Observação: </span>{ficha.observacao}</p>}
      </section>
      <DetalhesComanda valor={ficha.detalhesComanda} />
      {linkFicha ? <a href={linkFicha} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-blue-700 px-4 py-3 text-center text-sm font-bold text-white">VISUALIZAR FICHA</a> : <p className="text-sm text-zinc-400">Ficha não informada neste pedido.</p>}
      <details className="rounded-xl bg-zinc-900 p-4"><summary className="cursor-pointer text-sm font-bold">VER ANDAMENTO</summary><ul className="mt-3 space-y-2">{etapas.map((item) => <li key={item.nome} className="flex justify-between gap-3 text-sm"><span>{item.nome}</span><span className={item.concluida ? "text-emerald-400" : "text-zinc-500"}>{item.concluida ? "Concluída" : "Pendente"}</span></li>)}</ul></details>
    </div>
  </main>;
}

export default function ConsultaPedidoPage() {
  return <Suspense fallback={<p className="p-6 text-zinc-300">Carregando pedido...</p>}><ConsultaPedido /></Suspense>;
}
