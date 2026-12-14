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
const partesLeque = [
  { designer: "ALEXANDRE", cor: "#c9b4bc", caminho: "M57 30 A160 160 0 0 1 118.23 42.18 L68.48 162.28 A30 30 0 0 0 57 160 Z", x: 81, y: 64 },
  { designer: "LÁZARO", cor: "#b3c8be", caminho: "M118.23 42.18 A160 160 0 0 1 170.14 76.86 L78.21 168.79 A30 30 0 0 0 68.48 162.28 Z", x: 126, y: 83 },
  { designer: "EDIVAN", cor: "#b4c4ce", caminho: "M170.14 76.86 A160 160 0 0 1 204.82 128.77 L84.72 178.52 A30 30 0 0 0 78.21 168.79 Z", x: 159, y: 118 },
  { designer: "PAULÃO", cor: "#c5c9cf", caminho: "M204.82 128.77 A160 160 0 0 1 217 190 L87 190 A30 30 0 0 0 84.72 178.52 Z", x: 178, y: 157 },
];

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
    <main className="min-h-screen bg-[#101114] pb-28 text-zinc-100">
      <CabecalhoSenagraff />
      <div className="relative mx-auto max-w-5xl px-3 pb-6 sm:px-6">
        <MuralRecados afastarDoEquilibrio sireneAtiva={fichas.some((ficha) => ficha.urgenciaExtrema && !ficha.conferencia && !ficha.entregaStatus)} />


        <section className="mt-3 grid grid-cols-2 gap-2 sm:mt-5 sm:gap-3 lg:grid-cols-4" aria-label="Resumo dos pedidos">
          {indicadores.map(({ label, value, Icon, className }) => (
            <div key={label} className="flex min-h-12 items-center gap-2 rounded-xl border border-zinc-700/70 bg-zinc-800 px-3 py-2">
              <Icon size={16} className={`shrink-0 ${className}`} />
              <span className="min-w-0 text-xs font-semibold text-slate-100">{label}</span>
              <span className={`ml-auto text-base font-bold ${className}`}>{carregando ? "–" : value}</span>
            </div>
          ))}
        </section>

        <section aria-label="Distribuição de artes pendentes por designer">
          <div className={estilos.painel}>
            <svg id="leque-designers" className={`${estilos.leque} ${equilibrioAberto ? estilos.aberto : ""}`} viewBox="0 0 260 210" aria-hidden={!equilibrioAberto} role="img" aria-label="Pedidos na fila e urgentes por designer">
              {partesLeque.map(({ designer, cor, caminho, x, y }, indice) => {
                const fila = carregando ? "–" : String(artesPendentesPorDesigner[designer]?.total ?? 0).padStart(2, "0");
                const urgentes = carregando ? "–" : String(artesPendentesPorDesigner[designer]?.urgentes ?? 0).padStart(2, "0");
                return <g key={designer} className={`${estilos.parte} ${estilos[`parte${indice}`]}`}>
                  <title>{`${designer}: ${fila} na fila, ${urgentes} urgentes`}</title>
                  <path d={caminho} fill={cor} stroke="#101114" strokeWidth="2" />
                  <text x={x} y={y} textAnchor="middle" className={estilos.nome}>{designer}</text>
                  <text x={x} y={y + 12} textAnchor="middle" className={estilos.dado}>FILA <tspan className={estilos.numero}>{fila}</tspan></text>
                  <text x={x} y={y + 24} textAnchor="middle" className={estilos.dado}>URG. <tspan className={estilos.numero}>{urgentes}</tspan></text>
                </g>;
              })}
            </svg>
            <button type="button" className={estilos.bola} onClick={() => setEquilibrioAberto((aberto) => !aberto)} aria-expanded={equilibrioAberto} aria-controls="leque-designers" aria-label={`${equilibrioAberto ? "Fechar" : "Abrir"} pedidos por designer`}>
              <span>PEDIDOS<br />POR<br /><span className={estilos.indicacao}>DESIGNER</span></span>
            </button>
          </div>
        </section>
      </div>
      <Link href="/comercial?novo=1" aria-label="Criar novo pedido" title="Novo pedido" className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(145deg,#303238,#17181c)] text-white shadow-[0_6px_20px_#0009,inset_0_1px_4px_#ffffff20] transition hover:scale-105 active:scale-95">
        <Plus size={28} aria-hidden="true" />
      </Link>
      <AdminNavigation />
    </main>
  );
}
