"use client";

import { useEffect, useState } from "react";
import { MessageSquareWarning } from "lucide-react";
import { addDoc, collection, getFirestore, onSnapshot, query, serverTimestamp, where, type Timestamp } from "firebase/firestore";
import app from "../../firebase/config";
import type { Ficha } from "../lib/helpers";

type RecadoPedido = { id: string; mensagem: string; setor?: string; visto?: boolean; resolvido?: boolean; criadoEm?: Timestamp | null; resolvidoEm?: Timestamp | null };

export default function ProblemaPedido({ ficha, setor = "Costura", compacto = false }: { ficha: Ficha; setor?: "Costura" | "Prensa" | "Impressão" | "Conferência"; compacto?: boolean }) {
  const paraDesigner = setor === "Prensa" || setor === "Impressão";
  const [aberto, setAberto] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [recados, setRecados] = useState<RecadoPedido[]>([]);
  const [erroRecados, setErroRecados] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!ficha.id) return;
    const consulta = query(collection(getFirestore(app), "recados_producao"), where("fichaId", "==", ficha.id));
    return onSnapshot(consulta, (snapshot) => {
      setRecados(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as RecadoPedido)
        .filter((item) => item.setor === setor)
        .sort((a, b) => (b.criadoEm?.toMillis?.() || 0) - (a.criadoEm?.toMillis?.() || 0)));
      setErroRecados(false);
    }, () => setErroRecados(true));
  }, [ficha.id, setor]);

  const recadosVisiveis = recados.filter((recado) => {
    if (!recado.resolvido) return true;
    const data = recado.resolvidoEm?.toMillis?.() ?? recado.criadoEm?.toMillis?.();
    return !data || agora - data < 24 * 60 * 60 * 1000;
  });

  async function enviar() {
    const texto = mensagem.trim();
    if (!texto || !ficha.id || enviando) return;
    if (paraDesigner && !ficha.designer?.trim()) {
      setAviso("Este pedido não tem designer informado. Informe o designer antes de enviar a correção.");
      return;
    }
    setEnviando(true);
    setAviso("");
    try {
      await addDoc(collection(getFirestore(app), "recados_producao"), {
        fichaId: ficha.id, cliente: ficha.cliente || "Cliente não informado", setor,
        ...(paraDesigner ? { destinatarioDesigner: ficha.designer!.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase() } : {}),
        mensagem: texto, visto: false, resolvido: false, criadoEm: serverTimestamp(),
      });
      setMensagem("");
      setAberto(false);
      setAviso(paraDesigner ? `Recado enviado para ${ficha.designer}.` : "Recado enviado para o Início.");
    } catch {
      setAviso("Não foi possível enviar o recado. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return <div className={compacto ? "contents" : undefined}>
    <button type="button" onClick={() => { setAberto((atual) => !atual); setAviso(""); }} aria-expanded={aberto} className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl ${compacto ? "" : "border border-amber-500/40"} bg-amber-500/10 px-3 text-xs font-bold text-amber-200`}><MessageSquareWarning size={16} /> {compacto ? "RECADO" : setor === "Prensa" ? "PEDIR CORREÇÃO" : setor === "Impressão" ? "RECADO PARA DESIGNER" : "PROBLEMA NO PEDIDO"}</button>
    {aberto && <div className={`${compacto ? "col-span-2" : "mt-2"} space-y-2 rounded-xl border border-zinc-700 bg-zinc-900 p-3`}>
      <label className="block text-xs text-zinc-300">{paraDesigner ? `O que o designer precisa saber sobre o pedido de ${ficha.cliente}?` : `O que aconteceu com o pedido de ${ficha.cliente}?`}
        <textarea value={mensagem} onChange={(event) => setMensagem(event.target.value)} maxLength={500} rows={3} placeholder={setor === "Prensa" ? "Ex.: 01 costa e 01 manga L.D." : setor === "Impressão" ? "Ex.: Faltaram as golas e os patches" : "Ex.: Faltou uma manga"} className="mt-2 block w-full rounded-lg border border-zinc-700 bg-black p-2 text-sm text-white" />
      </label>
      <button type="button" onClick={enviar} disabled={!mensagem.trim() || !ficha.id || enviando} className="min-h-10 rounded-lg bg-blue-600 px-4 text-xs font-bold text-white disabled:opacity-50">{enviando ? "ENVIANDO..." : "ENVIAR RECADO"}</button>
    </div>}
    {aviso && <p role="status" className={`${compacto ? "col-span-2" : "mt-2"} text-xs text-zinc-300`}>{aviso}</p>}
    {erroRecados && <p role="alert" className={`${compacto ? "col-span-2" : "mt-2"} text-xs text-red-300`}>Não foi possível carregar os recados deste pedido.</p>}
    {recadosVisiveis.length > 0 && <div className={`${compacto ? "col-span-2" : "mt-2"} rounded-xl border border-zinc-700 bg-zinc-900 p-2.5`}>
      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-zinc-400">{setor === "Prensa" ? "Correções deste pedido" : "Recados deste pedido"}</p>
      <ul className="space-y-1.5">{recadosVisiveis.map((recado) => <li key={recado.id} className="rounded-lg bg-black/30 px-2 py-1.5 text-xs">
        <p className="whitespace-pre-wrap break-words text-zinc-100">{recado.mensagem}</p>
        <p className={`mt-0.5 text-[10px] font-semibold ${recado.resolvido ? "text-emerald-300" : "text-amber-300"}`}>
          {recado.resolvido ? "✓ Resolvido" : recado.visto ? "👍 Visto · Aguardando solução" : "Aguardando alguém ver"}
        </p>
      </li>)}</ul>
    </div>}
  </div>;
}
