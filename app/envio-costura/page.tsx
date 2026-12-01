"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, PackageCheck, Truck } from "lucide-react";
import Link from "next/link";
import { collection, doc, getFirestore, onSnapshot, runTransaction } from "firebase/firestore";
import app from "../../firebase/config";
import AdminNavigation from "../components/AdminNavigation";
import CabecalhoSenagraff from "../components/CabecalhoSenagraff";
import { atribuicaoDoCostureiro, formatarDataHora, materialProntoParaEnvioCostura, type Costureiro, type Ficha } from "../lib/helpers";

const db = getFirestore(app);

function AcoesTransporte({ ficha, recolhimento }: { ficha: Ficha; recolhimento: boolean }) {
  const [nome, setNome] = useState("");
  const [costureiro, setCostureiro] = useState<Costureiro | "">("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const destino = ficha.destinoCostura || costureiro;

  async function confirmar() {
    if (!nome.trim() || (!recolhimento && !destino) || !ficha.id || salvando) return;
    setSalvando(true);
    setErro("");
    try {
      await runTransaction(db, async (transacao) => {
        const ref = doc(db, "fichas", ficha.id!);
        const snapshot = await transacao.get(ref);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const atual = snapshot.data() as Ficha;
        if (recolhimento) {
          if (!atual.costuraConcluida || atual.retornoCosturaConfirmado || atual.conferencia) throw new Error("A situação deste pedido mudou. Atualize a tela.");
          transacao.update(ref, { retornoCosturaConfirmado: true, retornoCosturaPor: nome.trim(), retornoCosturaData: formatarDataHora() });
        } else {
          if (!materialProntoParaEnvioCostura(atual) || atual.costuraConcluida || atual.costureiroPaulo || atual.costureiroCelina || (atual.destinoCostura && atual.destinoCostura !== destino)) throw new Error("A situação deste pedido mudou. Atualize a tela.");
          transacao.update(ref, { ...atribuicaoDoCostureiro(destino as Costureiro), costura: true, costuraData: formatarDataHora(), costuraEnviadaPor: nome.trim(), controleTransporteCostura: true, retornoCosturaConfirmado: false });
        }
      });
      setNome("");
      setCostureiro("");
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível atualizar o pedido."); }
    finally { setSalvando(false); }
  }

  return <div className="mt-3 space-y-2">
    {!recolhimento && ficha.destinoCostura && <p className="text-xs text-zinc-300">Destino separado na Prensa: <strong className="text-white">{ficha.destinoCostura === "paulo" ? "Paulo" : "Celina"}</strong></p>}
    {!recolhimento && !ficha.destinoCostura && <label className="block text-xs text-zinc-300">Costureiro(a) — pedido anterior
      <select value={costureiro} onChange={(event) => setCostureiro(event.target.value as Costureiro | "")} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-700 bg-black px-3 text-white"><option value="">Selecione</option><option value="celina">Celina</option><option value="paulo">Paulo</option></select>
    </label>}
    <label className="block text-xs text-zinc-300">{recolhimento ? "Quem recolheu e trouxe o material?" : "Quem levou o material?"}
      <input value={nome} onChange={(event) => setNome(event.target.value)} maxLength={100} placeholder="Digite o nome" className="mt-1 min-h-11 w-full rounded-lg border border-zinc-700 bg-black px-3 text-sm text-white" />
    </label>
    {erro && <p role="alert" className="text-xs text-red-300">{erro}</p>}
    <button type="button" onClick={confirmar} disabled={salvando || !nome.trim() || (!recolhimento && !destino)} className="min-h-11 w-full rounded-xl bg-blue-600 px-3 text-xs font-bold text-white disabled:opacity-50">{salvando ? "SALVANDO..." : recolhimento ? "CONFIRMAR RECEBIMENTO NA EMPRESA" : "CONFIRMAR ENTREGA AO COSTUREIRO"}</button>
  </div>;
}

export default function EnvioCostura() {
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [aba, setAba] = useState<"envio" | "recolhimento">("envio");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => onSnapshot(collection(db, "fichas"), (snapshot) => {
    setFichas(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Ficha));
    setCarregando(false);
    setErro("");
  }, () => { setCarregando(false); setErro("Não foi possível carregar os pedidos."); }), []);

  const aguardandoEnvio = useMemo(() => fichas.filter((f) => f.venda && materialProntoParaEnvioCostura(f) && !f.costuraConcluida && !f.costureiroPaulo && !f.costureiroCelina && !f.entregaStatus), [fichas]);
  const aguardandoRetorno = useMemo(() => fichas.filter((f) => f.venda && f.costuraConcluida && f.controleTransporteCostura === true && !f.retornoCosturaConfirmado && !f.conferencia && !f.entregaStatus), [fichas]);
  const lista = (aba === "envio" ? aguardandoEnvio : aguardandoRetorno).slice().sort((a, b) => (a.entrega || "9999").localeCompare(b.entrega || "9999"));

  return <main className="min-h-screen bg-slate-800 pb-28 text-white">
    <CabecalhoSenagraff subtitulo="ENVIO PARA COSTURA" compacto />
    <div className="relative mx-auto max-w-md px-3">
      <div className="mb-3 mt-3 flex items-center gap-3"><Link href="/inicio" aria-label="Voltar ao início" className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900"><ArrowLeft size={18} /></Link><h1 className="text-xl font-bold">ENVIO PARA COSTURA</h1></div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={aba === "envio"} onClick={() => setAba("envio")} className={`min-h-11 rounded-xl border px-2 text-xs font-bold ${aba === "envio" ? "border-blue-400 bg-blue-600" : "border-zinc-700 bg-zinc-900 text-zinc-300"}`}><Truck size={15} className="mr-1 inline" /> A ENVIAR ({aguardandoEnvio.length})</button>
        <button type="button" aria-pressed={aba === "recolhimento"} onClick={() => setAba("recolhimento")} className={`min-h-11 rounded-xl border px-2 text-xs font-bold ${aba === "recolhimento" ? "border-blue-400 bg-blue-600" : "border-zinc-700 bg-zinc-900 text-zinc-300"}`}><PackageCheck size={15} className="mr-1 inline" /> A RECOLHER ({aguardandoRetorno.length})</button>
      </div>
      {erro ? <p role="alert" className="rounded-xl bg-zinc-900 p-4 text-sm text-red-300">{erro}</p> : carregando ? <p className="rounded-xl bg-zinc-900 p-4 text-sm text-zinc-300">Carregando pedidos...</p> : !lista.length ? <p className="rounded-xl bg-zinc-900 p-4 text-center text-xs text-zinc-400">Nenhum pedido {aba === "envio" ? "aguardando envio" : "aguardando recolhimento"}.</p> : <div className="space-y-3">{lista.map((ficha) => <article key={ficha.id} className="rounded-xl bg-zinc-950 p-4">
        <h2 className="font-bold">{ficha.cliente}</h2>
        <p className="mt-1 text-xs text-zinc-400">Entrega: <span className="text-zinc-200">{ficha.entrega ? ficha.entrega.split("-").reverse().join("/") : "Não informada"}</span></p>
        {aba === "recolhimento" && <><p className="mt-1 text-xs text-zinc-300">Costureiro(a): {ficha.costureiroCelina ? "Celina" : ficha.costureiroPaulo ? "Paulo" : "Não informado"}</p><p className="mt-1 text-xs text-zinc-400">Levado por: {ficha.costuraEnviadaPor || "Não informado"}{ficha.costuraData ? ` · ${ficha.costuraData}` : ""}</p></>}
        <AcoesTransporte ficha={ficha} recolhimento={aba === "recolhimento"} />
      </article>)}</div>}
    </div><AdminNavigation />
  </main>;
}
