"use client";

import { Check } from "lucide-react";
import app from "../../firebase/config";
import { getFirestore, doc, runTransaction } from "firebase/firestore";
import SectorDashboard from "../components/SectorDashboard";
import { Ficha, formatarDataHora } from "../lib/helpers";

const db = getFirestore(app);

const entryCondition = (ficha: Ficha) => ficha.prensa === true && ficha.destinoCostura !== "paulo";
const pendingCondition = (ficha: Ficha) =>
  ficha.prensa === true && ficha.corte === false;
const completedCondition = (ficha: Ficha) => ficha.corte === true;

async function marcarCortado(id: string) {
  try {
    await runTransaction(db, async (transacao) => {
      const ref = doc(db, "fichas", id);
      const snapshot = await transacao.get(ref);
      if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
      const ficha = snapshot.data() as Ficha;
      if (!ficha.prensa || ficha.destinoCostura === "paulo" || ficha.corte) throw new Error("Este pedido não está aguardando corte na empresa.");
      transacao.update(ref, { corte: true, corteData: formatarDataHora() });
    });
  } catch (error) {
    console.error(error);
    alert(error instanceof Error ? error.message : "Erro ao atualizar");
  }
}

export default function Corte() {
  return (
    <SectorDashboard
      title="CORTE"
      description="Pedidos aguardando corte"
      entryCondition={entryCondition}
      pendingCondition={pendingCondition}
      completedCondition={completedCondition}
      actionRenderer={(ficha: Ficha) => ficha.corte ? <p className="text-xs font-semibold text-emerald-400">Corte concluído{ficha.corteData ? ` · ${ficha.corteData}` : ""}</p> : (
        <button
          onClick={() => { if (window.confirm(`Confirmar que o pedido de ${ficha.cliente} foi cortado?`)) void marcarCortado(ficha.id || ""); }}
          className="w-full bg-orange-655 hover:bg-orange-700 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 rounded-xl py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
        >
          <Check size={14} /> CORTADO
        </button>
      )}
    />
  );
}
