"use client";

import { Suspense, useCallback, useState } from "react";
import { Check } from "lucide-react";
import { useSearchParams } from "next/navigation";
import AcessoIndividual from "../components/AcessoIndividual";
import app from "../../firebase/config";
import { getFirestore, doc, runTransaction } from "firebase/firestore";
import SectorDashboard from "../components/SectorDashboard";
import ProblemaPedido from "../components/ProblemaPedido";
import { type Costureiro, Ficha, formatarDataHora, materialProntoParaEnvioCostura } from "../lib/helpers";

const db = getFirestore(app);

function RecolherPedido({ ficha, costureiro }: { ficha: Ficha; costureiro?: Costureiro }) {
  const [nome, setNome] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function confirmar() {
    if (!ficha.id || !nome.trim() || salvando) return;
    if (!window.confirm(`Confirmar que ${nome.trim()} recolheu e trouxe o pedido de ${ficha.cliente} para a empresa?`)) return;
    setSalvando(true); setErro("");
    try {
      await runTransaction(db, async (transacao) => {
        const ref = doc(db, "fichas", ficha.id!);
        const snapshot = await transacao.get(ref);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const atual = snapshot.data() as Ficha;
        if (!atual.costuraConcluida || atual.controleTransporteCostura !== true || atual.retornoCosturaConfirmado || atual.conferencia || (costureiro === "paulo" && !atual.costureiroPaulo) || (costureiro === "celina" && !atual.costureiroCelina)) throw new Error("A situação do pedido mudou. Atualize a tela.");
        transacao.update(ref, { retornoCosturaConfirmado: true, retornoCosturaPor: nome.trim(), retornoCosturaData: formatarDataHora() });
      });
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível confirmar o recebimento."); }
    finally { setSalvando(false); }
  }

  return <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
    <p className="text-xs font-bold text-amber-200">COSTURA CONCLUÍDA · AGUARDANDO RECOLHIMENTO</p>
    <label className="block text-xs text-zinc-300">Quem recolheu e trouxe o material?
      <input value={nome} onChange={(event) => setNome(event.target.value)} maxLength={100} placeholder="Digite o nome" className="mt-1 min-h-11 w-full rounded-lg border border-zinc-700 bg-black px-3 text-sm text-white" />
    </label>
    {erro && <p role="alert" className="text-xs text-red-300">{erro}</p>}
    <button type="button" onClick={confirmar} disabled={!nome.trim() || salvando} className="min-h-11 w-full rounded-xl bg-blue-600 px-3 text-xs font-bold text-white disabled:opacity-50">{salvando ? "SALVANDO..." : "CONFIRMAR RECEBIMENTO NA EMPRESA"}</button>
  </div>;
}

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
      materialProntoParaEnvioCostura(ficha) && (!ficha.costuraConcluida || (ficha.controleTransporteCostura === true && !ficha.retornoCosturaConfirmado && !ficha.conferencia)) && pertenceAoCostureiro(ficha),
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
      pessoaNome={nomeCostureiro}
      pessoaSetor="costura"
      description={nomeCostureiro ? `Pedidos atribuídos a ${nomeCostureiro}` : "Pedidos aguardando costura"}
      entryCondition={entryCondition}
      pendingCondition={pendingCondition}
      completedCondition={completedCondition}
      actionRenderer={(ficha: Ficha) => (
        <div className="space-y-3">
          <ProblemaPedido ficha={ficha} />
          {ficha.costuraConcluida && ficha.controleTransporteCostura === true && !ficha.retornoCosturaConfirmado && !ficha.conferencia && <RecolherPedido ficha={ficha} costureiro={costureiro} />}
          {!ficha.costuraConcluida && <button
            onClick={() => { if (window.confirm(`Confirmar que a costura do pedido de ${ficha.cliente} foi concluída?`)) void marcarCosturaConcluida(ficha.id || "", costureiro); }}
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
      <AcessoIndividual setor="costura" parametro="costureiro" nomes={["CELINA", "PAULO"]}><CosturaContent /></AcessoIndividual>
    </Suspense>
  );
}
