"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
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
  { designer: "ALEXANDRE", cor: "#c9b4bc", caminho: "M65 10 A180 180 0 0 1 192.28 62.72 L110.25 144.75 A64 64 0 0 0 65 126 Z", x: 112, y: 72 },
  { designer: "LÁZARO", cor: "#b3c8be", caminho: "M192.28 62.72 A180 180 0 0 1 245 190 L129 190 A64 64 0 0 0 110.25 144.75 Z", x: 182, y: 137 },
  { designer: "EDIVAN", cor: "#b4c4ce", caminho: "M245 190 A180 180 0 0 1 192.28 317.28 L110.25 235.25 A64 64 0 0 0 129 190 Z", x: 182, y: 237 },
  { designer: "PAULÃO", cor: "#c5c9cf", caminho: "M192.28 317.28 A180 180 0 0 1 65 370 L65 254 A64 64 0 0 0 110.25 235.25 Z", x: 112, y: 302 },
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
  const [posicaoEquilibrio, setPosicaoEquilibrio] = useState<{ x: number; y: number } | null>(null);
  const botaoEquilibrio = useRef<HTMLButtonElement>(null);
  const posicaoFechada = useRef<{ x: number; y: number } | null>(null);
  const arrastoEquilibrio = useRef<{ x: number; y: number; dx: number; dy: number; moveu: boolean } | null>(null);
  const ignorarCliqueEquilibrio = useRef(false);

  function iniciarArrasto(evento: PointerEvent<HTMLButtonElement>) {
    if (evento.button !== 0) return;
    const caixa = evento.currentTarget.getBoundingClientRect();
    arrastoEquilibrio.current = { x: evento.clientX, y: evento.clientY, dx: evento.clientX - caixa.left, dy: evento.clientY - caixa.top, moveu: false };
    ignorarCliqueEquilibrio.current = false;
    evento.currentTarget.setPointerCapture(evento.pointerId);
  }

  function moverEquilibrio(evento: PointerEvent<HTMLButtonElement>) {
    const arrasto = arrastoEquilibrio.current;
    if (!arrasto || (!arrasto.moveu && Math.hypot(evento.clientX - arrasto.x, evento.clientY - arrasto.y) < 8)) return;
    arrasto.moveu = true;
    const limiteX = equilibrioAberto ? Math.max(0, window.innerWidth - 200) : window.innerWidth - 56;
    const minY = equilibrioAberto ? 111 : 0;
    const maxY = equilibrioAberto ? Math.max(minY, window.innerHeight - 252) : window.innerHeight - 56;
    setPosicaoEquilibrio({ x: Math.max(0, Math.min(limiteX, evento.clientX - arrasto.dx)), y: Math.max(minY, Math.min(maxY, evento.clientY - arrasto.dy)) });
  }

  function abrirEquilibrio() {
    if (ignorarCliqueEquilibrio.current) { ignorarCliqueEquilibrio.current = false; return; }
    if (!equilibrioAberto) {
      const caixa = botaoEquilibrio.current?.getBoundingClientRect();
      const x = caixa?.left ?? 16;
      const y = caixa?.top ?? window.innerHeight - 136;
      posicaoFechada.current = { x, y };
      setPosicaoEquilibrio({ x: Math.max(0, Math.min(window.innerWidth - 200, x)), y: Math.max(111, Math.min(window.innerHeight - 252, y)) });
    } else if (posicaoFechada.current) {
      setPosicaoEquilibrio(posicaoFechada.current);
    }
    setEquilibrioAberto((aberto) => !aberto);
  }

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
          <div className={estilos.painel} style={posicaoEquilibrio ? { left: posicaoEquilibrio.x - 20, top: posicaoEquilibrio.y - 111 } : undefined}>
            <svg id="leque-designers" className={`${estilos.leque} ${equilibrioAberto ? estilos.aberto : ""}`} viewBox="0 0 300 380" aria-hidden={!equilibrioAberto} role="img" aria-label="Pedidos na fila e urgentes por designer">
              {partesLeque.map(({ designer, cor, caminho, x, y }, indice) => {
                const fila = carregando ? "–" : String(artesPendentesPorDesigner[designer]?.total ?? 0).padStart(2, "0");
                const urgentes = carregando ? "–" : String(artesPendentesPorDesigner[designer]?.urgentes ?? 0).padStart(2, "0");
                return <g key={designer} className={`${estilos.parte} ${estilos[`parte${indice}`]}`}>
                  <title>{`${designer}: ${fila} na fila, ${urgentes} urgentes`}</title>
                  <path d={caminho} fill={cor} stroke="#101114" strokeWidth="2" />
                  <text x={x} y={y} textAnchor="middle" className={estilos.nome}>{designer}</text>
                  <text x={x} y={y + 16} textAnchor="middle" className={estilos.dado}>FILA <tspan className={estilos.numero}>{fila}</tspan></text>
                  <text x={x} y={y + 30} textAnchor="middle" className={estilos.dado}>URG. <tspan className={estilos.numero}>{urgentes}</tspan></text>
                </g>;
              })}
            </svg>
            <button ref={botaoEquilibrio} type="button" className={estilos.bola} onPointerDown={iniciarArrasto} onPointerMove={moverEquilibrio} onPointerUp={() => { ignorarCliqueEquilibrio.current = Boolean(arrastoEquilibrio.current?.moveu); arrastoEquilibrio.current = null; }} onPointerCancel={() => { ignorarCliqueEquilibrio.current = true; arrastoEquilibrio.current = null; }} onClick={abrirEquilibrio} aria-expanded={equilibrioAberto} aria-controls="leque-designers" aria-label={`${equilibrioAberto ? "Fechar" : "Abrir"} equilíbrio de pedidos. Arraste para mover.`}>
              <span>EQUILÍBRIO<br />DE PEDIDOS<br /><span className={estilos.indicacao}>DESIGNERS</span></span>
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
