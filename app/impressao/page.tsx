"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import app from "../../firebase/config";
import { getFirestore, doc, runTransaction } from "firebase/firestore";
import SectorDashboard from "../components/SectorDashboard";
import AcessoIndividual from "../components/AcessoIndividual";
import ProblemaPedido from "../components/ProblemaPedido";
import BotaoFicha from "../components/BotaoFicha";
import { Ficha, formatarDataHora } from "../lib/helpers";

const db = getFirestore(app);

const entryCondition = (ficha: Ficha) => ficha.exportacao === true;
const pendingCondition = (ficha: Ficha) =>
  ficha.exportacao === true && ficha.impressao === false;
const completedCondition = (ficha: Ficha) => ficha.impressao === true;

function AcaoImpressao({ ficha }: { ficha: Ficha }) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function marcarImpresso(nome: "ÍCARO" | "CÉSAR") {
    if (!ficha.id || salvando) return;
    if (!window.confirm(`Confirmar que ${nome} imprimiu o pedido de ${ficha.cliente}?`)) return;
    setSalvando(true);
    setErro("");
    try {
      const ref = doc(db, "fichas", ficha.id);
      await runTransaction(db, async (transacao) => {
        const snapshot = await transacao.get(ref);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const atual = snapshot.data() as Ficha;
        if (!atual.exportacao || atual.impressao) throw new Error("A situação do pedido mudou. Atualize a tela.");
        transacao.update(ref, { impressao: true, impressaoData: formatarDataHora(), impressoPor: nome });
      });
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível registrar a impressão.");
    } finally {
      setSalvando(false);
    }
  }

  if (ficha.impressao) return <p className="text-xs text-zinc-400">Impresso por: <span className="font-semibold text-white">{ficha.impressoPor || "Não informado"}</span></p>;
  return <div>
    <div className="grid grid-cols-2 gap-2">
      {(["ÍCARO", "CÉSAR"] as const).map((nome) => <button key={nome} type="button" disabled={salvando || !ficha.id} onClick={() => marcarImpresso(nome)} className="flex min-h-12 flex-col items-center justify-center rounded-xl bg-cyan-600 px-3 py-2 text-xs font-bold text-white transition-all hover:bg-cyan-700 disabled:opacity-50"><span className="flex items-center gap-1"><Check size={14} /> IMPRESSO</span><span>{nome}</span></button>)}
    </div>
    {erro && <p role="alert" className="mt-2 text-xs text-red-300">{erro}</p>}
  </div>;
}

function ImpressaoContent() {
  const impressor = useSearchParams().get("impressor") || "";
  const nomeImpressor = impressor.toUpperCase() === "ICARO" ? "ÍCARO" : impressor.toUpperCase() === "CESAR" ? "CÉSAR" : impressor.toUpperCase();
  return (
    <SectorDashboard
      title="IMPRESSÃO"
      pedidosRecolhidos
      pessoaNome={nomeImpressor}
      pessoaSetor="impressao"
      description="Pedidos aguardando impressão"
      entryCondition={entryCondition}
      pendingCondition={pendingCondition}
      completedCondition={completedCondition}
      actionRenderer={(ficha: Ficha) => <div className="grid grid-cols-2 gap-2"><BotaoFicha pdfLink={ficha.pdfLink} compacto />{!ficha.impressao && <ProblemaPedido ficha={ficha} setor="Impressão" compacto />}<div className="col-span-2"><AcaoImpressao ficha={ficha} /></div></div>}
    />
  );
}

export default function Impressao() {
  return <Suspense fallback={<main className="min-h-screen bg-slate-900 p-6 text-white">Carregando...</main>}><AcessoIndividual setor="impressao" parametro="impressor" nomes={["ÍCARO", "CÉSAR"]}><ImpressaoContent /></AcessoIndividual></Suspense>;
}
