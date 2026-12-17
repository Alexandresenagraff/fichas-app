"use client";

import { Check } from "lucide-react";
import app from "../../firebase/config";
import { getFirestore, doc, runTransaction } from "firebase/firestore";
import SectorDashboard from "../components/SectorDashboard";
import { Ficha, formatarDataHora, prontoParaConferencia } from "../lib/helpers";
import { erroConclusaoConferencia } from "../lib/validarConclusao";
import ConferenciaQuantidade from "../components/ConferenciaQuantidade";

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
      if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
      const atual = snapshot.data() as Ficha;
      const erro = erroConclusaoConferencia(atual.conferencia, atual.entregaStatus, prontoParaConferencia(atual));
      if (erro) throw new Error(erro);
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
      actionRenderer={(ficha: Ficha) => ficha.conferencia ? <><ConferenciaQuantidade ficha={ficha} /><p className="text-xs font-semibold text-emerald-400">Conferido e embalado{ficha.conferenciaData ? ` · ${ficha.conferenciaData}` : ""}</p></> : <div className="space-y-2"><ConferenciaQuantidade ficha={ficha} />
        <button
          onClick={() => { const itens = ficha.detalhesComanda?.itens || []; const total = itens.length ? itens.reduce((soma, item) => soma + item.quantidade, 0) : null; const aviso = total !== null && ficha.quantidadeConferida !== undefined && total !== ficha.quantidadeConferida ? ` A quantidade registrada (${ficha.quantidadeConferida}) difere da soma dos itens (${total}).` : ""; if (window.confirm(`Confirmar que o pedido de ${ficha.cliente} foi conferido e embalado?${aviso}`)) void marcarConferido(ficha.id || ""); }}
          className="w-full bg-teal-600 hover:bg-teal-700 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 rounded-xl py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
        >
          <Check size={14} /> CONFERIDO E EMBALADO
        </button>
      </div>}
    />
  );
}
