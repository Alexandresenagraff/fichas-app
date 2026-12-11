"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import app from "../../firebase/config";
import { getFirestore, doc, runTransaction } from "firebase/firestore";
import SectorDashboard from "../components/SectorDashboard";
import ProblemaPedido from "../components/ProblemaPedido";
import { Ficha, formatarDataHora, type Costureiro } from "../lib/helpers";

const db = getFirestore(app);

const entryCondition = (ficha: Ficha) => ficha.impressao === true;
const pendingCondition = (ficha: Ficha) =>
  ficha.impressao === true && ficha.prensa === false;
const completedCondition = (ficha: Ficha) => ficha.prensa === true;

function AcaoPrensa({ ficha }: { ficha: Ficha }) {
  const [destino, setDestino] = useState<Costureiro | "">("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  if (ficha.prensa) return <p className="text-xs text-zinc-400">Destino da costura: {ficha.destinoCostura === "paulo" ? "Paulo" : ficha.destinoCostura === "celina" ? "Celina" : "Não informado (pedido anterior)"}</p>;
  async function concluir() {
    if (!destino || !ficha.id || salvando) return;
    const nome = destino === "paulo" ? "Paulo" : "Celina";
    if (!window.confirm(`Confirmar prensagem concluída do pedido de ${ficha.cliente} e separar para ${nome}?`)) return;
    setSalvando(true); setErro("");
    try {
      await runTransaction(db, async (transacao) => {
        const ref = doc(db, "fichas", ficha.id!);
        const snapshot = await transacao.get(ref);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const atual = snapshot.data() as Ficha;
        if (!atual.impressao || atual.prensa) throw new Error("A situação do pedido mudou. Atualize a tela.");
        transacao.update(ref, { prensa: true, prensaData: formatarDataHora(), destinoCostura: destino, controleTransporteCostura: true });
      });
    } catch (error) { setErro(error instanceof Error ? error.message : "Erro ao atualizar."); }
    finally { setSalvando(false); }
  }
  return <div className="space-y-2">
    <label className="block text-xs text-zinc-300">Separar para costura
      <select value={destino} onChange={(event) => setDestino(event.target.value as Costureiro | "")} className="mt-1 min-h-11 w-full rounded-xl border border-zinc-700 bg-black px-3 text-white"><option value="">Selecione o destino</option><option value="paulo">Paulo — corte e costura externos</option><option value="celina">Celina — passa pelo corte da empresa</option></select>
    </label>
    {erro && <p role="alert" className="text-xs text-red-300">{erro}</p>}
    <button type="button" onClick={concluir} disabled={!destino || salvando} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white disabled:opacity-50"><Check size={14} /> {salvando ? "SALVANDO..." : "PRENSAGEM CONCLUÍDA"}</button>
  </div>;
}

export default function Prensa() {
  return (
    <SectorDashboard
      title="PRENSA"
      description="Pedidos aguardando prensagem"
      entryCondition={entryCondition}
      pendingCondition={pendingCondition}
      completedCondition={completedCondition}
      actionRenderer={(ficha: Ficha) => <div className="space-y-2">{!ficha.prensa && <ProblemaPedido ficha={ficha} setor="Prensa" />}<AcaoPrensa ficha={ficha} /></div>}
    />
  );
}
