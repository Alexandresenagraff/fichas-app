"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { doc, getFirestore, onSnapshot, runTransaction } from "firebase/firestore";
import { CheckCircle2, Printer } from "lucide-react";
import app from "../../firebase/config";
import { AcessoNome } from "../components/AcessoIndividual";
import { formatarDataHora, type Ficha } from "../lib/helpers";

type Impressor = "ÍCARO" | "CÉSAR";
const db = getFirestore(app);

function RegistrarImpressao() {
  const id = useSearchParams().get("id") || "";
  const [resultado, setResultado] = useState<{ id: string; ficha: Ficha | null; erro?: boolean } | null>(null);
  const [nome, setNome] = useState<Impressor | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!id || id.includes("/") || id === "." || id === "..") return;
    return onSnapshot(doc(db, "fichas", id), (snapshot) => {
      setResultado({ id, ficha: snapshot.exists() ? { ...snapshot.data() as Ficha, id: snapshot.id } : null });
    }, () => setResultado({ id, ficha: null, erro: true }));
  }, [id]);

  async function confirmar() {
    if (!nome || salvando || !id) return;
    setSalvando(true);
    setErro("");
    try {
      const ref = doc(db, "fichas", id);
      await runTransaction(db, async (transacao) => {
        const snapshot = await transacao.get(ref);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const atual = snapshot.data() as Ficha;
        if (atual.impressao) throw new Error("Este pedido já foi marcado como impresso.");
        if (!atual.exportacao) throw new Error("Este pedido ainda não está aguardando impressão.");
        transacao.update(ref, { impressao: true, impressaoData: formatarDataHora(), impressoPor: nome });
      });
      setConcluido(true);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível registrar a impressão. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  const moldura = (conteudo: React.ReactNode) => <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-5 py-10 text-white"><section className="w-full max-w-md rounded-3xl bg-zinc-900 p-6 shadow-xl">{conteudo}</section></main>;

  if (!id || id.includes("/") || id === "." || id === "..") return moldura(<p>Pedido não informado ou QR Code inválido.</p>);
  if (!resultado || resultado.id !== id) return moldura(<p>Carregando pedido...</p>);
  if (!resultado.ficha) return moldura(<p>{resultado.erro ? "Não foi possível carregar o pedido. Confira sua conexão e tente novamente." : "Pedido não encontrado."}</p>);

  const ficha = resultado.ficha;
  const conteudo = <>
    <div className="flex items-center gap-3 text-sky-300"><Printer size={22} /><p className="text-xs font-bold tracking-widest">REGISTRAR IMPRESSÃO</p></div>
    <h1 className="mt-5 break-words text-xl font-bold">{ficha.cliente || "Cliente não informado"}</h1>
    {ficha.numeroPedido && <p className="mt-1 text-sm text-zinc-400">Pedido nº {ficha.numeroPedido}</p>}
    {concluido ? <div role="status" className="mt-6 rounded-2xl bg-emerald-950/60 p-4 text-emerald-200"><CheckCircle2 className="mb-2" size={24} /><p className="font-semibold">Impressão registrada!</p><p className="mt-1 text-sm">Impresso por {nome}.</p></div> : ficha.impressao ? <p className="mt-6 rounded-xl bg-zinc-800 p-4 text-sm text-zinc-200">Este pedido já foi marcado como impresso{ficha.impressoPor ? ` por ${ficha.impressoPor}` : ""}.</p> : !ficha.exportacao ? <p className="mt-6 rounded-xl bg-amber-950/50 p-4 text-sm text-amber-200">Este pedido ainda não está aguardando impressão.</p> : nome ? <>
      <p className="mt-6 text-base">Confirmar que <strong>{nome}</strong> imprimiu o pedido de <strong>{ficha.cliente || "cliente não informado"}</strong>?</p>
      {erro && <p role="alert" className="mt-3 text-sm text-red-300">{erro}</p>}
      <button type="button" disabled={salvando} onClick={confirmar} className="mt-5 min-h-12 w-full rounded-xl bg-blue-600 px-4 font-bold text-white disabled:opacity-50">{salvando ? "REGISTRANDO..." : "SIM, CONFIRMAR IMPRESSÃO"}</button>
      <button type="button" disabled={salvando} onClick={() => { setNome(null); setErro(""); }} className="mt-2 min-h-12 w-full text-sm text-zinc-300">Cancelar / trocar pessoa</button>
    </> : <>
      <p className="mt-6 text-sm text-zinc-300">Quem imprimiu este pedido?</p>
      <div className="mt-3 grid grid-cols-2 gap-3">{(["ÍCARO", "CÉSAR"] as const).map((pessoa) => <button key={pessoa} type="button" onClick={() => setNome(pessoa)} className="min-h-12 rounded-xl bg-blue-600 px-4 font-bold text-white">{pessoa}</button>)}</div>
    </>}
  </>;

  return nome && !concluido && !ficha.impressao && ficha.exportacao ? <AcessoNome key={nome} nome={nome} setor="impressao" voltar={() => setNome(null)}>{moldura(conteudo)}</AcessoNome> : moldura(conteudo);
}

export default function RegistrarImpressaoPage() {
  return <Suspense fallback={<p className="p-6 text-white">Carregando pedido...</p>}><RegistrarImpressao /></Suspense>;
}
