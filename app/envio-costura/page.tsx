"use client";

import { useEffect, useMemo, useState } from "react";
import { Truck } from "lucide-react";
import Link from "next/link";
import { collection, doc, getFirestore, onSnapshot, runTransaction } from "firebase/firestore";
import app from "../../firebase/config";
import AdminNavigation from "../components/AdminNavigation";
import TituloSetor from "../components/TituloSetor";
import AvatarPessoa from "../components/AvatarPessoa";
import { cartaoPedido } from "../lib/estilosSetor";
import BotaoFicha from "../components/BotaoFicha";
import { atribuicaoDoCostureiro, formatarDataHora, materialProntoParaEnvioCostura, type Costureiro, type Ficha } from "../lib/helpers";

const db = getFirestore(app);

function AcoesTransporte({ ficha }: { ficha: Ficha }) {
  const [nome, setNome] = useState("");
  const [costureiro, setCostureiro] = useState<Costureiro | "">("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const destino = ficha.destinoCostura || costureiro;

  async function confirmar() {
    if (!nome.trim() || !destino || !ficha.id || salvando) return;
    if (!window.confirm(`Confirmar que ${nome.trim()} levou o pedido de ${ficha.cliente} para ${destino === "paulo" ? "Paulo" : "Celina"}?`)) return;
    setSalvando(true);
    setErro("");
    try {
      await runTransaction(db, async (transacao) => {
        const ref = doc(db, "fichas", ficha.id!);
        const snapshot = await transacao.get(ref);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const atual = snapshot.data() as Ficha;
        if (!materialProntoParaEnvioCostura(atual) || atual.costuraConcluida || atual.costureiroPaulo || atual.costureiroCelina || (atual.destinoCostura && atual.destinoCostura !== destino)) throw new Error("A situação deste pedido mudou. Atualize a tela.");
        transacao.update(ref, { ...atribuicaoDoCostureiro(destino as Costureiro), costura: true, costuraData: formatarDataHora(), costuraEnviadaPor: nome.trim(), controleTransporteCostura: true, retornoCosturaConfirmado: false });
      });
      setNome("");
      setCostureiro("");
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível atualizar o pedido."); }
    finally { setSalvando(false); }
  }

  return <div className="mt-3 space-y-2">
    {ficha.destinoCostura && <p className="text-xs text-zinc-300">Destino separado na Prensa: <strong className="text-white">{ficha.destinoCostura === "paulo" ? "Paulo" : "Celina"}</strong></p>}
    {!ficha.destinoCostura && <label className="block text-xs text-zinc-300">Costureiro(a) — pedido anterior
      <select value={costureiro} onChange={(event) => setCostureiro(event.target.value as Costureiro | "")} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-700 bg-black px-3 text-white"><option value="">Selecione</option><option value="celina">Celina</option><option value="paulo">Paulo</option></select>
    </label>}
    <label className="block text-xs text-zinc-300">Quem levou o material?
      <input value={nome} onChange={(event) => setNome(event.target.value)} maxLength={100} placeholder="Digite o nome" className="mt-1 min-h-11 w-full rounded-lg border border-zinc-700 bg-black px-3 text-sm text-white" />
    </label>
    {erro && <p role="alert" className="text-xs text-red-300">{erro}</p>}
    <button type="button" onClick={confirmar} disabled={salvando || !nome.trim() || !destino} className="min-h-11 w-full rounded-xl bg-blue-600 px-3 text-xs font-bold text-white disabled:opacity-50">{salvando ? "SALVANDO..." : "CONFIRMAR ENTREGA AO COSTUREIRO"}</button>
  </div>;
}

export default function EnvioCostura() {
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => onSnapshot(collection(db, "fichas"), (snapshot) => {
    setFichas(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Ficha));
    setCarregando(false);
    setErro("");
  }, () => { setCarregando(false); setErro("Não foi possível carregar os pedidos."); }), []);

  const aguardandoEnvio = useMemo(() => fichas.filter((f) => f.venda && materialProntoParaEnvioCostura(f) && !f.costuraConcluida && !f.costureiroPaulo && !f.costureiroCelina && !f.entregaStatus), [fichas]);
  const lista = aguardandoEnvio.slice().sort((a, b) => (a.entrega || "9999").localeCompare(b.entrega || "9999"));

  return <main className="min-h-screen bg-slate-800 pb-28 text-white">
    <TituloSetor nome="ENVIO PARA COSTURA" />
    <div className="relative mx-auto max-w-md px-3 pt-7">
      <div className="mt-2 flex items-center gap-3"><Link href="/inicio" aria-label="Voltar ao início" className="rounded-full"><AvatarPessoa nome="" setor="costura" /></Link></div>
      <div aria-hidden="true" className="barra-navegacao-brilho relative mt-5 mb-5 h-px" />
      <p className="mb-3 flex min-h-11 items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs font-bold"><Truck size={15} /> A ENVIAR ({aguardandoEnvio.length})</p>
      {erro ? <p role="alert" className="rounded-xl bg-zinc-900 p-4 text-sm text-red-300">{erro}</p> : carregando ? <p className="rounded-xl bg-zinc-900 p-4 text-sm text-zinc-300">Carregando pedidos...</p> : !lista.length ? <p className="rounded-xl bg-zinc-900 p-4 text-center text-xs text-zinc-400">Nenhum pedido aguardando envio.</p> : <div className="space-y-3">{lista.map((ficha) => <article key={ficha.id} className={cartaoPedido}>
        <h2 className="font-bold">{ficha.cliente}</h2>
        <p className="mt-1 text-xs text-zinc-400">Entrega: <span className="text-zinc-200">{ficha.entrega ? ficha.entrega.split("-").reverse().join("/") : "Não informada"}</span></p>
        <BotaoFicha pdfLink={ficha.pdfLink} />
        <AcoesTransporte ficha={ficha} />
      </article>)}</div>}
    </div><AdminNavigation />
  </main>;
}
