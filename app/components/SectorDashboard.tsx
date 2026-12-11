"use client";

import { useEffect, useState, Suspense, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, RotateCw, Search, X } from "lucide-react";

import app from "../../firebase/config";
import { getFirestore, collection, onSnapshot } from "firebase/firestore";
import { Ficha, categoriaDaFicha } from "../lib/helpers";
import { DashboardSkeleton, KpiSkeleton } from "./Skeleton";
import ClientPdfLink from "./ClientPdfLink";
import BotaoFicha from "./BotaoFicha";
import AdminNavigation from "./AdminNavigation";
import CabecalhoSenagraff from "./CabecalhoSenagraff";

const db = getFirestore(app);

interface SectorDashboardProps {
  title: string;
  description: string;
  entryCondition: (ficha: Ficha) => boolean;
  pendingCondition: (ficha: Ficha) => boolean;
  completedCondition: (ficha: Ficha) => boolean;
  actionRenderer: (ficha: Ficha) => React.ReactNode;
}

function SectorDashboardContent({
  title,
  description,
  entryCondition,
  pendingCondition,
  completedCondition,
  actionRenderer,
}: SectorDashboardProps) {
  const router = useRouter();
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroAtivo, setFiltroAtivo] = useState<string | null>(null);
  const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "fichas"),
      (snapshot) => {
        const lista: Ficha[] = [];
        snapshot.forEach((item) => {
          const dados = item.data() as Ficha;
          if (dados.venda && entryCondition(dados)) {
            lista.push({ ...dados, id: item.id });
          }
        });
        setFichas(lista);
        setCarregando(false);
        setAtualizadoEm(new Date());
      },
      (error) => {
        console.error("Error onSnapshot sector:", error);
        setCarregando(false);
      }
    );
    return () => unsubscribe();
  }, [entryCondition]);

  const fichasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return fichas.filter((ficha) => {
      return !termo || (ficha.cliente || "").toLowerCase().includes(termo);
    });
  }, [fichas, busca]);

  const pendentes = useMemo(() => fichasFiltradas.filter((f) => pendingCondition(f)), [fichasFiltradas, pendingCondition]);
  const concluidas = useMemo(() => fichasFiltradas.filter((f) => completedCondition(f)), [fichasFiltradas, completedCondition]);

  const contagem = useMemo(() => {
    return {
      urgentes: pendentes.filter((f) => categoriaDaFicha(f) === "urgentes").length,
      atrasados: pendentes.filter((f) => categoriaDaFicha(f) === "atrasados").length,
      noPrazo: pendentes.filter((f) => categoriaDaFicha(f) === "noPrazo").length,
      finalizados: concluidas.length,
    };
  }, [pendentes, concluidas]);

  function toggleFiltro(id: string) {
    setFiltroAtivo((prev) => (prev === id ? null : id));
  }

  const listaExibida = useMemo(() => {
    if (filtroAtivo === "finalizados") return concluidas;
    if (filtroAtivo === "urgentes") return pendentes.filter((f) => categoriaDaFicha(f) === "urgentes");
    if (filtroAtivo === "atrasados") return pendentes.filter((f) => categoriaDaFicha(f) === "atrasados");
    if (filtroAtivo === "noPrazo") return pendentes.filter((f) => categoriaDaFicha(f) === "noPrazo");
    return pendentes;
  }, [filtroAtivo, pendentes, concluidas]);

  const cardStyle = (id: string) => {
    const isSelected = filtroAtivo === id;
    const base = "flex min-h-11 items-center gap-2 rounded-xl border px-2 py-1 text-left cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] ";
    if (id === "urgentes") {
      return base + (isSelected 
        ? "bg-zinc-800 border-amber-500/70 ring-1 ring-amber-500/50" 
        : "bg-zinc-900 border-zinc-800/80 hover:bg-zinc-800");
    }
    if (id === "atrasados") {
      return base + (isSelected 
        ? "bg-zinc-800 border-red-500/70 ring-1 ring-red-500/50" 
        : "bg-zinc-900 border-zinc-800/80 hover:bg-zinc-800");
    }
    if (id === "noPrazo") {
      return base + (isSelected 
        ? "bg-zinc-800 border-blue-500/70 ring-1 ring-blue-500/50" 
        : "bg-zinc-900 border-zinc-800/80 hover:bg-zinc-800");
    }
    if (id === "finalizados") {
      return base + (isSelected 
        ? "bg-zinc-800 border-green-500/70 ring-1 ring-green-500/50" 
        : "bg-zinc-900 border-zinc-800/80 hover:bg-zinc-800");
    }
    return base + "bg-zinc-900 border-zinc-800/80 hover:bg-zinc-800";
  };

  return (
    <main className="min-h-screen bg-slate-800 pb-28 text-white">
      <CabecalhoSenagraff subtitulo={title.split(" — ")[0]} compacto />
      <div className="relative max-w-md mx-auto px-3">
        {/* HEADER */}
        <div className="flex items-center justify-between mb-5 mt-2">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/fichas")}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 active:scale-95 transition-all duration-150 text-zinc-300 hover:text-white"
              title="Voltar"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
              <p className="text-slate-300 text-xs">{description}</p>
            </div>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 active:scale-95 transition-all duration-150 rounded-full w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white"
            title="Atualizar"
          >
            <RotateCw size={16} />
          </button>
        </div>

        {/* PESQUISA */}
        <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-3 mb-4 relative flex items-center gap-2">
          <Search size={16} className="text-zinc-500 ml-1" />
          <input
            type="text"
            placeholder="Pesquisar Cliente"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full bg-transparent text-sm text-white placeholder-zinc-500 outline-none"
          />
          {busca && (
            <button
              onClick={() => setBusca("")}
              className="absolute right-5 text-zinc-500 hover:text-white transition-colors"
              title="Limpar busca"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* CONTADORES */}
        {carregando ? (
          <KpiSkeleton />
        ) : (
          <div className="grid grid-cols-2 gap-1 rounded-t-xl border border-b-0 border-zinc-900 bg-zinc-950 px-2 pt-2">
            <button
              onClick={() => toggleFiltro("urgentes")}
              className={cardStyle("urgentes")}
              aria-pressed={filtroAtivo === "urgentes"}
            >
              <span className="text-[10px] font-bold tracking-wide text-zinc-400">URGENTES</span>
              <strong className="text-base font-extrabold text-amber-400">{contagem.urgentes}</strong>
            </button>
            <button
              onClick={() => toggleFiltro("atrasados")}
              className={cardStyle("atrasados")}
              aria-pressed={filtroAtivo === "atrasados"}
            >
              <span className="text-[10px] font-bold tracking-wide text-zinc-400">ATRASADOS</span>
              <strong className="text-base font-extrabold text-red-400">{contagem.atrasados}</strong>
            </button>
            <button
              onClick={() => toggleFiltro("noPrazo")}
              className={cardStyle("noPrazo")}
              aria-pressed={filtroAtivo === "noPrazo"}
            >
              <span className="text-[10px] font-bold tracking-wide text-zinc-400">NO PRAZO</span>
              <strong className="text-base font-extrabold text-blue-400">{contagem.noPrazo}</strong>
            </button>
            <button
              onClick={() => toggleFiltro("finalizados")}
              className={cardStyle("finalizados")}
              aria-pressed={filtroAtivo === "finalizados"}
            >
              <span className="text-[10px] font-bold tracking-wide text-zinc-400">FINALIZADOS</span>
              <strong className="text-base font-extrabold text-green-400">{contagem.finalizados}</strong>
            </button>
          </div>
        )}

        <div className={`mb-4 rounded-b-xl border border-t-0 border-zinc-900 bg-zinc-950 p-2 ${carregando ? "mt-1 rounded-t-xl border-t" : ""}`}>
        <button
          onClick={() => setFiltroAtivo(null)}
          aria-pressed={filtroAtivo === null}
          className={`flex min-h-11 w-full items-center gap-2 rounded-xl border px-2 py-1 text-left cursor-pointer transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] ${
            filtroAtivo === null
              ? "bg-zinc-800/80 border-zinc-700/60 ring-1 ring-zinc-700/60"
              : "bg-zinc-900 border-zinc-800/80 hover:bg-zinc-800"
          }`}
        >
          <span className="text-[10px] font-bold tracking-wide text-zinc-400">TODOS</span>
          <strong className="text-base font-extrabold text-white">
            {carregando ? "..." : fichasFiltradas.length}
          </strong>
        </button>
        </div>

        {/* LISTA */}
        <div className="space-y-3">
          {carregando ? (
            <DashboardSkeleton />
          ) : listaExibida.length > 0 ? (
            listaExibida.map((ficha) => (
              <div
                key={ficha.id}
                className="bg-zinc-950 border border-zinc-900 rounded-2xl p-5 shadow-lg transition-all duration-200 hover:border-zinc-800/80"
              >
                <div className="flex items-start justify-between mb-3 gap-2">
                  <ClientPdfLink
                    pdfLink={ficha.pdfLink}
                    className="text-lg font-bold uppercase break-words flex-1 leading-tight text-white"
                  >
                    {ficha.cliente}
                  </ClientPdfLink>
                  {ficha.entrega && categoriaDaFicha(ficha) === "atrasados" && (
                    <span className="bg-red-600/90 text-white text-[9px] font-extrabold tracking-wider px-2 py-0.5 rounded-md flex-shrink-0">
                      ATRASADO
                    </span>
                  )}
                  {ficha.entrega && categoriaDaFicha(ficha) === "urgentes" && (
                    <span className="bg-amber-500/90 text-black text-[9px] font-extrabold tracking-wider px-2 py-0.5 rounded-md flex-shrink-0">
                      URGENTE
                    </span>
                  )}
                </div>

                {ficha.vendedor && (
                  <p className="text-xs text-zinc-400 mb-1">
                    Vendedor: <span className="text-white font-medium">{ficha.vendedor}</span>
                  </p>
                )}

                {ficha.designer && (
                  <p className="text-xs text-zinc-400 mb-1">
                    Designer: <span className="text-white font-medium">{ficha.designer}</span>
                  </p>
                )}

                {ficha.pedido && (
                  <p className="text-xs text-zinc-400 mb-1">
                    Data Pedido: <span className="text-white font-medium">{ficha.pedido.split("-").reverse().join("/")}</span>
                  </p>
                )}

                {ficha.entrega && (
                  <p className="text-xs text-zinc-400 mb-1.5">
                    Data Entrega: <span className="text-white font-medium">{ficha.entrega.split("-").reverse().join("/")}</span>
                  </p>
                )}

                {ficha.observacao && (
                  <div className="bg-zinc-900/60 rounded-xl p-2.5 mb-4 text-xs text-zinc-400 border border-zinc-800/40">
                    <span className="font-semibold text-zinc-500 block mb-0.5">Observação:</span>
                    <p className="break-words">{ficha.observacao}</p>
                  </div>
                )}

                <BotaoFicha pdfLink={ficha.pdfLink} />
                <div className="mt-2 transition-all duration-200">
                  {actionRenderer(ficha)}
                </div>
              </div>
            ))
          ) : (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-zinc-400 text-xs">
              {busca
                ? "Nenhum cliente encontrado"
                : "Nenhum pedido aguardando ação deste setor"}
            </div>
          )}
        </div>

        {atualizadoEm && (
          <p className="text-center text-zinc-600 text-[10px] mt-6 tracking-wide">
            ATUALIZADO EM {atualizadoEm.toLocaleTimeString()}
          </p>
        )}
      </div>
      <AdminNavigation />
    </main>
  );
}

export default function SectorDashboard(props: SectorDashboardProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-black text-white p-3">
          <div className="max-w-md mx-auto">
            <DashboardSkeleton />
          </div>
        </main>
      }
    >
      <SectorDashboardContent {...props} />
    </Suspense>
  );
}
