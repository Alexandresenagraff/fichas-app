"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Plus } from "lucide-react";
import Link from "next/link";
import { collection, getFirestore, onSnapshot } from "firebase/firestore";
import app from "../../firebase/config";
import AdminNavigation from "../components/AdminNavigation";
import MuralRecados from "../components/MuralRecados";
import { categoriaDaFicha, DESIGNERS, Ficha } from "../lib/helpers";
import estilos from "./equilibrio.module.css";

const db = getFirestore(app);
const coresDesigner: Record<string, string> = {
  ALEXANDRE: "#c9b4bc",
  "LÁZARO": "#b3c8be",
  EDIVAN: "#b4c4ce",
  "PAULÃO": "#c5c9cf",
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
    <main className={`${estilos.fundoInicio} text-zinc-100`}>
      <header className={estilos.cabecalho}>
        <div className={estilos.fotos} aria-hidden="true">
          <div className={`${estilos.foto} ${estilos.fachada}`} />
        </div>
        <div className={estilos.marca}>
          <p className="text-center text-xs font-bold tracking-[0.12em] text-zinc-200 sm:text-sm">BEM-VINDO À</p>
          <p className="mt-3 text-center text-[clamp(2.4rem,10.5vw,2.85rem)] font-bold leading-none tracking-tight sm:text-[3.2rem]"><span className="relative inline-block">SENAGRAFF<span aria-label="marca registrada" className="absolute left-full top-0 ml-0.5 text-[10px] font-normal leading-none tracking-normal sm:text-xs">®</span></span></p>
          <p className="text-center text-[10px] font-bold leading-tight tracking-[0.12em] text-zinc-200 sm:text-xs">UNIFORMES ESPORTIVOS</p>
        </div>
      </header>
      <div className="relative mx-auto max-w-5xl px-3 pb-6 sm:px-6">
        <MuralRecados afastarDoEquilibrio sireneAtiva={fichas.some((ficha) => ficha.urgenciaExtrema && !ficha.conferencia && !ficha.entregaStatus)} />


        <p className="pt-5 pb-3 text-center text-[10px] font-bold tracking-[0.12em] text-zinc-200 sm:text-xs">DISTRIBUIÇÃO E ACOMPANHAMENTO DE PEDIDOS</p>
        <section className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" aria-label="Resumo dos pedidos">
          {indicadores.map(({ label, value, Icon, className }) => (
            <div key={label} className={`${estilos.indicador} flex min-h-12 items-center gap-2 rounded-xl border border-zinc-700/70 bg-zinc-800 px-3 py-2`}>
              <Icon size={16} className={`shrink-0 ${className}`} />
              <span className="min-w-0 text-xs font-semibold text-slate-100">{label}</span>
              <span className={`ml-auto text-base font-bold ${className}`}>{carregando ? "–" : value}</span>
            </div>
          ))}
        </section>

        <section aria-label="Distribuição de artes pendentes por designer">
          <div className={estilos.painel}>
            <div id="pedidos-por-designer" className={`${estilos.lista} ${equilibrioAberto ? estilos.aberto : ""}`} aria-hidden={!equilibrioAberto}>
              {DESIGNERS.map((designer) => {
                const fila = carregando ? "–" : String(artesPendentesPorDesigner[designer]?.total ?? 0).padStart(2, "0");
                const urgentes = carregando ? "–" : String(artesPendentesPorDesigner[designer]?.urgentes ?? 0).padStart(2, "0");
                return <div key={designer} className={estilos.cartao} style={{ borderLeftColor: coresDesigner[designer] || "#c5c9cf" }}>
                  <span className={estilos.nome}>{designer}</span>
                  <span className={estilos.dado}>NA FILA <strong>{fila}</strong></span>
                  <span className={estilos.dado}>URG. <strong>{urgentes}</strong></span>
                </div>;
              })}
            </div>
            <button type="button" className={estilos.bola} onClick={() => setEquilibrioAberto((aberto) => !aberto)} aria-expanded={equilibrioAberto} aria-controls="pedidos-por-designer" aria-label={`${equilibrioAberto ? "Fechar" : "Abrir"} pedidos por designer`}>
              <span>PEDIDOS<br />POR<br /><span className={estilos.indicacao}>DESIGNER</span></span>
            </button>
          </div>
        </section>
      </div>
      <Link href="/comercial?novo=1&origem=inicio" aria-label="Criar novo pedido" title="Novo pedido" className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(145deg,#303238,#17181c)] text-white shadow-[0_6px_20px_#0009,inset_0_1px_4px_#ffffff20] transition hover:scale-105 active:scale-95">
        <Plus size={28} aria-hidden="true" />
      </Link>
      <AdminNavigation />
    </main>
  );
}
