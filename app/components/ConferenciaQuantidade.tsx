"use client";

import { useState } from "react";
import { doc, getFirestore, runTransaction } from "firebase/firestore";
import app from "../../firebase/config";
import { formatarDataHora, type Ficha } from "../lib/helpers";
import ProblemaPedido from "./ProblemaPedido";

export default function ConferenciaQuantidade({ ficha }: { ficha: Ficha }) {
  const [valor, setValor] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState("");
  const itens = ficha.detalhesComanda?.itens || [];
  const total = itens.length && itens.every(item => Number.isSafeInteger(item.quantidade) && item.quantidade > 0) ? itens.reduce((soma, item) => soma + item.quantidade, 0) : null;
  const numero = valor === "" ? null : Number(valor);
  const divergente = numero !== null && total !== null && numero !== total;
  async function salvar() {
    if (!ficha.id || numero === null || !Number.isSafeInteger(numero) || numero < 0 || salvando) return;
    setSalvando(true); setAviso("");
    try {
      const ref = doc(getFirestore(app), "fichas", ficha.id);
      await runTransaction(getFirestore(app), async transacao => {
        const atual = await transacao.get(ref);
        if (!atual.exists()) throw new Error("Pedido não encontrado.");
        if (atual.data().conferencia || atual.data().entregaStatus) throw new Error("O pedido já foi conferido ou finalizado.");
        transacao.update(ref, { quantidadeConferida: numero, quantidadeConferidaData: formatarDataHora() });
      });
      setValor(""); setAviso("Quantidade registrada.");
    } catch (e) { setAviso(e instanceof Error ? e.message : "Não foi possível salvar a quantidade."); }
    finally { setSalvando(false); }
  }
  return <div className="space-y-2 rounded-xl bg-zinc-900 p-3 text-xs text-zinc-300">
    <p className="font-semibold text-white">CONFERÊNCIA DE QUANTIDADE</p>
    <p>Quantidade nos itens da comanda: <strong className="text-white">{total ?? "não informada"}</strong></p>
    <p className="text-[10px] text-zinc-400">Soma das quantidades cadastradas; confira conjuntos e itens que não sejam peças individuais.</p>
    {ficha.quantidadeConferida !== undefined && <p>Última quantidade registrada: <strong>{ficha.quantidadeConferida}</strong>{total !== null && ficha.quantidadeConferida !== total && <span className="text-amber-300"> · diferente da comanda</span>}</p>}
    {!ficha.conferencia && <><label className="block">Quantidade recebida<input type="number" min="0" step="1" inputMode="numeric" value={valor} onChange={e => { setValor(e.target.value); setAviso(""); }} placeholder="Informe a quantidade" className="mt-1 min-h-10 w-full rounded-lg bg-black px-3 text-white" /></label>
      {divergente && <p role="status" className="text-amber-300">A quantidade difere da comanda em {Math.abs(total! - numero!)}. Confira ou envie um recado.</p>}
      <button type="button" onClick={salvar} disabled={numero === null || !Number.isSafeInteger(numero) || numero < 0 || salvando} className="min-h-10 rounded-lg bg-blue-700 px-3 font-semibold text-white disabled:opacity-40">{salvando ? "SALVANDO..." : "SALVAR QUANTIDADE"}</button>
      {aviso && <p role="status">{aviso}</p>}
      <ProblemaPedido ficha={ficha} setor="Conferência" />
    </>}
  </div>;
}
