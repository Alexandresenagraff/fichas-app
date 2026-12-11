"use client";

import { useEffect, useState } from "react";
import { Check, ThumbsUp, X } from "lucide-react";
import Image from "next/image";
import { collection, doc, getFirestore, onSnapshot, query, serverTimestamp, updateDoc, where, type Timestamp } from "firebase/firestore";
import app from "../../firebase/config";
import { prepararSireneExtrema, tocarBipRecado } from "../lib/notificationSounds";

type Recado = { id: string; cliente: string; setor: string; mensagem: string; visto: boolean; resolvido: boolean; criadoEm?: Timestamp | null; resolvidoEm?: Timestamp | null };
const db = getFirestore(app);

export default function MuralRecados({ sireneAtiva = false, designer, afastarDoEquilibrio = false }: { sireneAtiva?: boolean; designer?: string; afastarDoEquilibrio?: boolean }) {
  const [recados, setRecados] = useState<Recado[]>([]);
  const [aberto, setAberto] = useState(false);
  const [historico, setHistorico] = useState(false);
  const [erro, setErro] = useState("");
  const [atualizando, setAtualizando] = useState("");
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const destinatario = designer?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
    const tituloOriginal = document.title;
    let inicializado = false;
    let idsConhecidos = new Set<string>();
    const prepararSom = () => prepararSireneExtrema();
    if (destinatario) {
      window.addEventListener("pointerdown", prepararSom);
      window.addEventListener("keydown", prepararSom);
    }
    const consulta = destinatario
      ? query(collection(db, "recados_producao"), where("destinatarioDesigner", "==", destinatario))
      : query(collection(db, "recados_producao"), where("setor", "==", "Costura"));
    const cancelar = onSnapshot(consulta, { includeMetadataChanges: true }, (snapshot) => {
      const lista = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Recado);
      if (destinatario) {
        const quantidade = lista.filter((recado) => !recado.resolvido).length;
        document.title = quantidade ? `(${quantidade}) ${tituloOriginal}` : tituloOriginal;
        if (inicializado && lista.some((recado) => !recado.resolvido && !idsConhecidos.has(recado.id))) void tocarBipRecado();
        idsConhecidos = new Set(lista.map((recado) => recado.id));
        if (!snapshot.metadata.fromCache) inicializado = true;
      }
      setRecados(lista.sort((a, b) => (b.criadoEm?.toMillis?.() || 0) - (a.criadoEm?.toMillis?.() || 0)));
      setErro("");
    }, () => setErro("Não foi possível carregar os recados."));
    return () => {
      cancelar();
      if (destinatario) {
        document.title = tituloOriginal;
        window.removeEventListener("pointerdown", prepararSom);
        window.removeEventListener("keydown", prepararSom);
      }
    };
  }, [designer]);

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
  const exibidos = historico ? recados.filter((recado) => {
    if (!recado.resolvido) return false;
    const data = recado.resolvidoEm?.toMillis?.() ?? recado.criadoEm?.toMillis?.();
    return !data || agora - data < 24 * 60 * 60 * 1000;
  }) : pendentes;
  return <section>
    {(pendentes.length > 0 || aberto || erro) && <button type="button" onClick={() => setAberto((atual) => !atual)} aria-label={`Abrir recados: ${pendentes.length} pendentes`} aria-expanded={aberto} aria-controls="mural-recados" className={`fixed left-4 z-40 flex h-14 w-14 items-center justify-center bg-transparent transition-transform hover:scale-105 ${sireneAtiva || afastarDoEquilibrio ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom))]" : "bottom-[calc(5rem+env(safe-area-inset-bottom))]"}`}>
      <Image src="/icone-recados.png" alt="" width={56} height={56} unoptimized className="h-14 w-14 object-contain drop-shadow-lg" />
      {pendentes.length > 0 && <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white" aria-label={`${pendentes.length} recados pendentes`}>{pendentes.length}</span>}
    </button>}
    {aberto && <div id="mural-recados" className={`fixed left-4 z-50 max-h-[55vh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-slate-600 bg-slate-900 p-3 text-white shadow-xl ${sireneAtiva || afastarDoEquilibrio ? "bottom-[calc(13.5rem+env(safe-area-inset-bottom))]" : "bottom-[calc(9rem+env(safe-area-inset-bottom))]"}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold">{designer ? (historico ? "RECADOS RESOLVIDOS" : "RECADOS DA PRODUÇÃO") : (historico ? "RECADOS RESOLVIDOS" : "RECADOS PENDENTES")}</p><div className="flex items-center gap-2"><button type="button" onClick={() => setHistorico((atual) => !atual)} className="min-h-9 text-xs font-semibold text-sky-300">{historico ? "Ver pendentes" : "Ver resolvidos"}</button><button type="button" onClick={() => setAberto(false)} aria-label="Fechar recados" className="p-2 text-slate-300"><X size={16} /></button></div></div>
      {erro && <p role="alert" className="mb-2 text-xs text-red-300">{erro}</p>}
      {!exibidos.length ? <p className="py-2 text-xs text-slate-400">{historico ? "Nenhum recado resolvido." : "Nenhum recado pendente."}</p> : <ul className="space-y-2">{exibidos.map((recado) => <li key={recado.id} className="rounded-lg bg-slate-800 p-3 text-xs">
        <p className="font-bold text-white">{recado.cliente} <span className="font-normal text-slate-300">· {recado.setor}</span></p>
        <p className="mt-1 whitespace-pre-wrap break-words text-slate-100">{recado.mensagem}</p>
        <p className="mt-1 text-[10px] text-slate-400">{recado.criadoEm?.toDate ? recado.criadoEm.toDate().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Enviando data..."}{recado.visto ? " · Visto" : " · Ainda não marcado como visto"}</p>
        {!historico && <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={recado.visto || Boolean(atualizando)} onClick={() => atualizar(recado, "visto")} className="flex min-h-9 items-center gap-1 rounded-lg border border-sky-400/40 px-3 text-sky-200 disabled:opacity-50"><ThumbsUp size={14} /> {recado.visto ? "Visto" : "Marcar como visto"}</button><button type="button" disabled={Boolean(atualizando)} onClick={() => atualizar(recado, "resolvido")} className="flex min-h-9 items-center gap-1 rounded-lg border border-emerald-400/40 px-3 text-emerald-200 disabled:opacity-50"><Check size={14} /> Resolvido</button></div>}
      </li>)}</ul>}
      <p className="mt-3 text-[10px] text-slate-400">O visto não identifica quem leu. Recados resolvidos ficam visíveis por 24 horas; pendências permanecem até serem resolvidas.</p>
    </div>}
    {!aberto && erro && <span role="alert" className="sr-only">{erro}</span>}
  </section>;
}
