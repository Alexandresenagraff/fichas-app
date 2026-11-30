"use client";

import { useState } from "react";
import { MessageSquareWarning } from "lucide-react";
import { addDoc, collection, getFirestore, serverTimestamp } from "firebase/firestore";
import app from "../../firebase/config";
import type { Ficha } from "../lib/helpers";

export default function ProblemaPedido({ ficha }: { ficha: Ficha }) {
  const [aberto, setAberto] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");

  async function enviar() {
    const texto = mensagem.trim();
    if (!texto || !ficha.id || enviando) return;
    setEnviando(true);
    setAviso("");
    try {
      await addDoc(collection(getFirestore(app), "recados_producao"), {
        fichaId: ficha.id, cliente: ficha.cliente || "Cliente não informado", setor: "Costura",
        mensagem: texto, visto: false, resolvido: false, criadoEm: serverTimestamp(),
      });
      setMensagem("");
      setAberto(false);
      setAviso("Recado enviado para o Início.");
    } catch {
      setAviso("Não foi possível enviar o recado. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return <div>
    <button type="button" onClick={() => { setAberto((atual) => !atual); setAviso(""); }} aria-expanded={aberto} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-bold text-amber-200"><MessageSquareWarning size={16} /> PROBLEMA NO PEDIDO</button>
    {aberto && <div className="mt-2 space-y-2 rounded-xl border border-zinc-700 bg-zinc-900 p-3">
      <label className="block text-xs text-zinc-300">O que aconteceu com o pedido de {ficha.cliente}?
        <textarea value={mensagem} onChange={(event) => setMensagem(event.target.value)} maxLength={500} rows={3} placeholder="Ex.: Faltou uma manga" className="mt-2 block w-full rounded-lg border border-zinc-700 bg-black p-2 text-sm text-white" />
      </label>
      <button type="button" onClick={enviar} disabled={!mensagem.trim() || !ficha.id || enviando} className="min-h-10 rounded-lg bg-blue-600 px-4 text-xs font-bold text-white disabled:opacity-50">{enviando ? "ENVIANDO..." : "ENVIAR RECADO"}</button>
    </div>}
    {aviso && <p role="status" className="mt-2 text-xs text-zinc-300">{aviso}</p>}
  </div>;
}
