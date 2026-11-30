"use client";

import { useEffect, useState } from "react";
import { Check, MessageCircle, ThumbsUp, X } from "lucide-react";
import { collection, doc, getFirestore, onSnapshot, serverTimestamp, updateDoc, type Timestamp } from "firebase/firestore";
import app from "../../firebase/config";

type Recado = { id: string; cliente: string; setor: string; mensagem: string; visto: boolean; resolvido: boolean; criadoEm?: Timestamp | null };
const db = getFirestore(app);

export default function MuralRecados() {
  const [recados, setRecados] = useState<Recado[]>([]);
  const [aberto, setAberto] = useState(false);
  const [historico, setHistorico] = useState(false);
  const [erro, setErro] = useState("");
  const [atualizando, setAtualizando] = useState("");

  useEffect(() => onSnapshot(collection(db, "recados_producao"), (snapshot) => {
    setRecados(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Recado).sort((a, b) => (b.criadoEm?.toMillis?.() || 0) - (a.criadoEm?.toMillis?.() || 0)));
    setErro("");
  }, () => setErro("Não foi possível carregar os recados.")), []);

  async function atualizar(recado: Recado, acao: "visto" | "resolvido") {
    if (atualizando) return;
    setAtualizando(recado.id);
    setErro("");
    try {
      await updateDoc(doc(db, "recados_producao", recado.id), acao === "visto" ? { visto: true, vistoEm: serverTimestamp() } : { resolvido: true, resolvidoEm: serverTimestamp() });
    } catch { setErro("Não foi possível atualizar o recado. Tente novamente."); }
    finally { setAtualizando(""); }
  }

  const pendentes = recados.filter((recado) => !recado.resolvido);
  const exibidos = historico ? recados.filter((recado) => recado.resolvido) : pendentes;
  return <section className="mt-3">
    <button type="button" onClick={() => setAberto((atual) => !atual)} aria-expanded={aberto} aria-controls="mural-recados" className="relative flex min-h-11 items-center gap-2 rounded-xl border border-slate-600 bg-slate-700 px-3 text-sm font-semibold text-white">
      <MessageCircle size={20} /> Recados
      {pendentes.length > 0 && <span className="flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white" aria-label={`${pendentes.length} recados pendentes`}>{pendentes.length}</span>}
    </button>
    {aberto && <div id="mural-recados" className="mt-2 rounded-xl border border-slate-600 bg-slate-900 p-3 text-white">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold">{historico ? "RECADOS RESOLVIDOS" : "RECADOS PENDENTES"}</p><div className="flex items-center gap-2"><button type="button" onClick={() => setHistorico((atual) => !atual)} className="min-h-9 text-xs font-semibold text-sky-300">{historico ? "Ver pendentes" : "Ver resolvidos"}</button><button type="button" onClick={() => setAberto(false)} aria-label="Fechar recados" className="p-2 text-slate-300"><X size={16} /></button></div></div>
      {erro && <p role="alert" className="mb-2 text-xs text-red-300">{erro}</p>}
      {!exibidos.length ? <p className="py-2 text-xs text-slate-400">{historico ? "Nenhum recado resolvido." : "Nenhum recado pendente."}</p> : <ul className="space-y-2">{exibidos.map((recado) => <li key={recado.id} className="rounded-lg bg-slate-800 p-3 text-xs">
        <p className="font-bold text-white">{recado.cliente} <span className="font-normal text-slate-300">· {recado.setor}</span></p>
        <p className="mt-1 whitespace-pre-wrap break-words text-slate-100">{recado.mensagem}</p>
        <p className="mt-1 text-[10px] text-slate-400">{recado.criadoEm?.toDate ? recado.criadoEm.toDate().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Enviando data..."}{recado.visto ? " · Visto" : " · Ainda não marcado como visto"}</p>
        {!historico && <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={recado.visto || Boolean(atualizando)} onClick={() => atualizar(recado, "visto")} className="flex min-h-9 items-center gap-1 rounded-lg border border-sky-400/40 px-3 text-sky-200 disabled:opacity-50"><ThumbsUp size={14} /> {recado.visto ? "Visto" : "Marcar como visto"}</button><button type="button" disabled={Boolean(atualizando)} onClick={() => atualizar(recado, "resolvido")} className="flex min-h-9 items-center gap-1 rounded-lg border border-emerald-400/40 px-3 text-emerald-200 disabled:opacity-50"><Check size={14} /> Resolvido</button></div>}
      </li>)}</ul>}
      <p className="mt-3 text-[10px] text-slate-400">O visto não identifica quem leu. Os recados resolvidos ficam no histórico.</p>
    </div>}
    {!aberto && erro && <p role="alert" className="mt-1 text-xs text-red-300">{erro}</p>}
  </section>;
}
