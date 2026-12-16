"use client";

import { Truck, Store } from "lucide-react";
import app from "../../firebase/config";
import { getFirestore, doc, runTransaction } from "firebase/firestore";
import SectorDashboard from "../components/SectorDashboard";
import { Ficha, formatarDataHora } from "../lib/helpers";
import { erroConclusaoEntrega } from "../lib/validarConclusao";

const db = getFirestore(app);

const entryCondition = (ficha: Ficha) => ficha.conferencia === true;
const pendingCondition = (ficha: Ficha) =>
  ficha.conferencia === true && ficha.entregaStatus === false;
const completedCondition = (ficha: Ficha) => ficha.entregaStatus === true;

async function concluirEntrega(id: string, modo: "envio" | "retirada") {
  try {
    const ref = doc(db, "fichas", id);
    await runTransaction(db, async (transacao) => {
      const snapshot = await transacao.get(ref);
      if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
      const atual = snapshot.data() as Ficha;
      const erro = erroConclusaoEntrega(atual.conferencia, atual.entregaStatus);
      if (erro) throw new Error(erro);
      transacao.update(ref, { entregaStatus: true, envio: modo === "envio", retirada: modo === "retirada", entregaData: formatarDataHora() });
    });
  } catch (error) {
    console.error(error);
    alert(error instanceof Error ? error.message : "Não foi possível atualizar o pedido.");
  }
}

export default function Envio() {
  return (
    <SectorDashboard
      title="ENVIO"
      description="Pedidos prontos para entrega"
      entryCondition={entryCondition}
      pendingCondition={pendingCondition}
      completedCondition={completedCondition}
      actionRenderer={(ficha: Ficha) => ficha.entregaStatus ? (
        <p className="text-xs font-semibold text-emerald-400">{ficha.envio ? "Envio registrado" : ficha.retirada ? "Retirada registrada" : "Entrega finalizada"}{ficha.entregaData ? ` · ${ficha.entregaData}` : ""}</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => { if (window.confirm(`Confirmar o envio do pedido de ${ficha.cliente}?`)) void concluirEntrega(ficha.id || "", "envio"); }}
            className="w-full bg-indigo-600 hover:bg-indigo-755 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 rounded-xl py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Truck size={14} /> ENVIO
          </button>
          <button
            onClick={() => { if (window.confirm(`Confirmar a retirada do pedido de ${ficha.cliente}?`)) void concluirEntrega(ficha.id || "", "retirada"); }}
            className="w-full bg-green-600 hover:bg-green-755 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 rounded-xl py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Store size={14} /> RETIRADA
          </button>
        </div>
      )}
    />
  );
}
