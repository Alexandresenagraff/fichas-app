"use client";

import { Check } from "lucide-react";
import { doc, getFirestore, runTransaction } from "firebase/firestore";
import app from "../../firebase/config";
import SectorDashboard from "../components/SectorDashboard";
import { formatarDataHora, prontoParaPatch, type Ficha } from "../lib/helpers";

const db = getFirestore(app);
const entrada = (ficha: Ficha) => prontoParaPatch(ficha) && (!ficha.conferencia || Boolean(ficha.patchAplicado));
const pendente = (ficha: Ficha) => entrada(ficha) && !ficha.patchAplicado && !ficha.entregaStatus;
const concluido = (ficha: Ficha) => entrada(ficha) && ficha.patchAplicado === true;

async function aplicar(ficha: Ficha) {
  if (!ficha.id || ficha.patchAplicado || !window.confirm(`Confirmar que o patch do pedido de ${ficha.cliente} foi aplicado?`)) return;
  try {
    const ref = doc(db, "fichas", ficha.id);
    await runTransaction(db, async (transacao) => {
      const snapshot = await transacao.get(ref);
      if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
      const atual = snapshot.data() as Ficha;
      if (!prontoParaPatch(atual) || atual.patchAplicado || atual.conferencia || atual.entregaStatus) throw new Error("A situação do pedido mudou. Atualize a tela.");
      transacao.update(ref, { patchAplicado: true, patchData: formatarDataHora() });
    });
  } catch (erro) { alert(erro instanceof Error ? erro.message : "Não foi possível atualizar o pedido."); }
}

export default function Patch() {
  return <SectorDashboard title="PATCH" description="Pedidos aguardando aplicação de patch" entryCondition={entrada} pendingCondition={pendente} completedCondition={concluido} actionRenderer={(ficha) => ficha.patchAplicado ? <p className="text-xs font-semibold text-emerald-300">Patch aplicado{ficha.patchData ? ` · ${ficha.patchData}` : ""}</p> : <button type="button" onClick={() => void aplicar(ficha)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-purple-600 px-3 text-xs font-bold text-white hover:bg-purple-700"><Check size={14} /> PATCH APLICADO</button>} />;
}
