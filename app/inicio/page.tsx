"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Plus } from "lucide-react";
import Link from "next/link";
import { collection, getFirestore, onSnapshot } from "firebase/firestore";
import app from "../../firebase/config";
import AdminNavigation from "../components/AdminNavigation";
import CabecalhoSenagraff from "../components/CabecalhoSenagraff";
import MuralRecados from "../components/MuralRecados";
import { categoriaDaFicha, DESIGNERS, Ficha } from "../lib/helpers";
import estilos from "./equilibrio.module.css";

const db = getFirestore(app);
const coresDesigner: Record<string, string> = {
  ALEXANDRE: "bg-[#c9b4bc] text-rose-950",
  "LÁZARO": "bg-[#b3c8be] text-emerald-950",
  EDIVAN: "bg-[#b4c4ce] text-sky-950",
  "PAULÃO": "bg-[#c5c9cf] text-black",
};

function normalizarDesigner(nome?: string) {
  return (nome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

export default function Inicio() {
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [equilibrioAberto, setEquilibrioAberto] = useState(false);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "fichas"),
      (snapshot) => {
        setFichas(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Ficha));
        setCarregando(false);
      },
      (error) => {
        console.error("Erro ao carregar resumo administrativo:", error);
        setCarregando(false);
      }
    );

    return unsubscribe;
  }, []);

  const resumo = useMemo(() => ({
    ativos: fichas.filter((ficha) => !ficha.entregaStatus).length,
    urgentes: fichas.filter((ficha) => !ficha.entregaStatus && categoriaDaFicha(ficha) === "urgentes").length,
    atrasados: fichas.filter((ficha) => !ficha.entregaStatus && categoriaDaFicha(ficha) === "atrasados").length,
    finalizados: fichas.filter((ficha) => ficha.entregaStatus).length,
  }), [fichas]);

  const artesPendentesPorDesigner = useMemo(() => {
    return DESIGNERS.reduce<Record<string, { total: number; urgentes: number }>>((contagens, designer) => {
      const designerNormalizado = normalizarDesigner(designer);
      const artesPendentes = fichas.filter(
        (ficha) => normalizarDesigner(ficha.designer) === designerNormalizado && !ficha.exportacao && !ficha.entregaStatus
      );

      contagens[designer] = {
        total: artesPendentes.length,
        urgentes: artesPendentes.filter((ficha) => categoriaDaFicha(ficha) === "urgentes").length,
      };
      return contagens;
    }, {});
  }, [fichas]);

  const indicadores = [
    { label: "Em andamento", value: resumo.ativos, Icon: Clock3, className: "text-blue-300" },
    { label: "Urgentes", value: resumo.urgentes, Icon: AlertTriangle, className: "text-amber-300" },
    { label: "Atrasados", value: resumo.atrasados, Icon: AlertTriangle, className: "text-red-300" },
    { label: "Finalizados", value: resumo.finalizados, Icon: CheckCircle2, className: "text-emerald-300" },
  ];

  return (
    <main className="min-h-screen bg-slate-800 pb-28 text-slate-900">
      <CabecalhoSenagraff />
      <div className="relative mx-auto max-w-5xl px-3 pb-6 sm:px-6">
        <MuralRecados sireneAtiva={fichas.some((ficha) => ficha.urgenciaExtrema && !ficha.conferencia && !ficha.entregaStatus)} />

        <section className="mt-3 grid grid-cols-2 gap-2 sm:mt-5 sm:gap-3 lg:grid-cols-4" aria-label="Resumo dos pedidos">
          {indicadores.map(({ label, value, Icon, className }) => (
            <div key={label} className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-600 bg-slate-700 px-3 py-2">
              <Icon size={16} className={`shrink-0 ${className}`} />
              <span className="min-w-0 text-xs font-semibold text-slate-100">{label}</span>
              <span className={`ml-auto text-base font-bold ${className}`}>{carregando ? "–" : value}</span>
            </div>
          ))}
        </section>

        <section className="mt-4 sm:mt-6" aria-label="Distribuição de artes pendentes por designer">
          <div className={estilos.painel}>
            <button type="button" className={estilos.bola} onClick={() => setEquilibrioAberto((aberto) => !aberto)} aria-expanded={equilibrioAberto} aria-controls="leque-designers" aria-label={`${equilibrioAberto ? "Fechar" : "Abrir"} equilíbrio de pedidos`}>
              <span>EQUILÍBRIO<br />DE PEDIDOS</span><span className={estilos.indicacao} aria-hidden="true">{equilibrioAberto ? "−" : "+"}</span>
            </button>
            <div id="leque-designers" className={`${estilos.leque} ${equilibrioAberto ? estilos.aberto : ""}`} aria-hidden={!equilibrioAberto}>
              {DESIGNERS.map((designer) => (
                <div key={designer} className={`${estilos.faixa} ${coresDesigner[designer] || "bg-slate-600 text-white"}`}>
                  <span className={estilos.nome}>{designer}</span>
                  <span className={estilos.dado}>NA FILA <strong>{carregando ? "–" : String(artesPendentesPorDesigner[designer].total).padStart(2, "0")}</strong></span>
                  <span className={estilos.dado}>URG. <strong>{carregando ? "–" : String(artesPendentesPorDesigner[designer].urgentes).padStart(2, "0")}</strong></span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
      <Link href="/comercial?novo=1" aria-label="Criar novo pedido" title="Novo pedido" className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-blue-700 text-white shadow-lg transition hover:scale-105 hover:bg-blue-800 active:scale-95">
        <Plus size={28} aria-hidden="true" />
      </Link>
      <AdminNavigation />
    </main>
  );
}
