"use client";

import { Suspense, useCallback } from "react";
import { Check } from "lucide-react";
import { useSearchParams } from "next/navigation";
import app from "../../firebase/config";
import { getFirestore, doc, runTransaction } from "firebase/firestore";
import SectorDashboard from "../components/SectorDashboard";
import ProblemaPedido from "../components/ProblemaPedido";
import { type Costureiro, Ficha, formatarDataHora, materialProntoParaEnvioCostura } from "../lib/helpers";

const db = getFirestore(app);

async function marcarCosturaConcluida(id: string, costureiro?: Costureiro) {
  try {
    await runTransaction(db, async (transacao) => {
      const ref = doc(db, "fichas", id);
      const snapshot = await transacao.get(ref);
      if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
      const ficha = snapshot.data() as Ficha;
      if (!materialProntoParaEnvioCostura(ficha) || ficha.costuraConcluida || (!ficha.costureiroPaulo && !ficha.costureiroCelina) || (costureiro === "paulo" && !ficha.costureiroPaulo) || (costureiro === "celina" && !ficha.costureiroCelina) || (ficha.controleTransporteCostura === true && !ficha.costura)) throw new Error("O pedido ainda não foi entregue para este costureiro ou já foi concluído.");
      transacao.update(ref, { costura: true, costuraConcluida: true, costuraConcluidaData: formatarDataHora(), controleTransporteCostura: true, retornoCosturaConfirmado: false });
    });
  } catch (error) {
    console.error(error);
    alert(error instanceof Error ? error.message : "Erro ao atualizar");
  }
}

function CosturaContent() {
  const searchParams = useSearchParams();
  const costureiroParam = searchParams.get("costureiro");
  const costureiro: Costureiro | undefined =
    costureiroParam === "celina" || costureiroParam === "paulo"
      ? costureiroParam
      : undefined;

  const pertenceAoCostureiro = useCallback(
    (ficha: Ficha) => {
      if (ficha.controleTransporteCostura === true && !ficha.costura) return false;
      if (!costureiro) return Boolean(ficha.costureiroPaulo || ficha.costureiroCelina);
      return costureiro === "celina" ? ficha.costureiroCelina : ficha.costureiroPaulo;
    },
    [costureiro]
  );

  const entryCondition = useCallback(
    (ficha: Ficha) => materialProntoParaEnvioCostura(ficha) && pertenceAoCostureiro(ficha),
    [pertenceAoCostureiro]
  );
  const pendingCondition = useCallback(
    (ficha: Ficha) =>
      materialProntoParaEnvioCostura(ficha) && ficha.costuraConcluida === false && pertenceAoCostureiro(ficha),
    [pertenceAoCostureiro]
  );
  const completedCondition = useCallback(
    (ficha: Ficha) => ficha.costuraConcluida === true && pertenceAoCostureiro(ficha),
    [pertenceAoCostureiro]
  );

  const nomeCostureiro = costureiro === "celina" ? "CELINA" : costureiro === "paulo" ? "PAULO" : "";

  return (
    <SectorDashboard
      title={nomeCostureiro ? `COSTURA — ${nomeCostureiro}` : "COSTURA"}
      description={nomeCostureiro ? `Pedidos atribuídos a ${nomeCostureiro}` : "Pedidos aguardando costura"}
      entryCondition={entryCondition}
      pendingCondition={pendingCondition}
      completedCondition={completedCondition}
      actionRenderer={(ficha: Ficha) => (
        <div className="space-y-3">
          <ProblemaPedido ficha={ficha} />
          {!ficha.costuraConcluida && <button
            onClick={() => marcarCosturaConcluida(ficha.id || "", costureiro)}
            className="w-full bg-pink-600 hover:bg-pink-700 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 rounded-xl py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Check size={14} /> COSTURA CONCLUÍDA
          </button>}
        </div>
      )}
    />
  );
}

export default function Costura() {
  return (
    <Suspense fallback={null}>
      <CosturaContent />
    </Suspense>
  );
}
