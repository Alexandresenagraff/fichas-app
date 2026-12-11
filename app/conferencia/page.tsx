"use client";

import { Check } from "lucide-react";
import app from "../../firebase/config";
import { getFirestore, doc, runTransaction } from "firebase/firestore";
import SectorDashboard from "../components/SectorDashboard";
import { Ficha, formatarDataHora, prontoParaConferencia } from "../lib/helpers";

const db = getFirestore(app);

const entryCondition = (ficha: Ficha) => prontoParaConferencia(ficha);
const pendingCondition = (ficha: Ficha) =>
  prontoParaConferencia(ficha) && ficha.conferencia === false;
const completedCondition = (ficha: Ficha) => ficha.conferencia === true;

async function marcarConferido(id: string) {
  try {
    await runTransaction(db, async (transacao) => {
      const ref = doc(db, "fichas", id);
      const snapshot = await transacao.get(ref);
      if (!snapshot.exists() || !prontoParaConferencia(snapshot.data() as Ficha)) throw new Error("Confirme o recolhimento e, quando necessário, a aplicação do patch antes da conferência.");
      transacao.update(ref, { conferencia: true, conferenciaData: formatarDataHora() });
    });
  } catch (error) {
    console.error(error);
    alert(error instanceof Error ? error.message : "Erro ao atualizar");
  }
}

export default function Conferencia() {
  return (
    <SectorDashboard
      title="CONFERÊNCIA"
      description="Pedidos aguardando conferência e embalagem"
      entryCondition={entryCondition}
      pendingCondition={pendingCondition}
      completedCondition={completedCondition}
      actionRenderer={(ficha: Ficha) => (
        <button
          onClick={() => { if (window.confirm(`Confirmar que o pedido de ${ficha.cliente} foi conferido e embalado?`)) void marcarConferido(ficha.id || ""); }}
          className="w-full bg-teal-600 hover:bg-teal-700 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 rounded-xl py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
        >
          <Check size={14} /> CONFERIDO E EMBALADO
        </button>
      )}
    />
  );
}
