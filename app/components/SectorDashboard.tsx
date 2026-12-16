"use client";

import { useEffect, useState, Suspense, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, Eye, EyeOff, Palette, RotateCw, Search, Truck, UserRound, X } from "lucide-react";

import app from "../../firebase/config";
import { getFirestore, collection, onSnapshot } from "firebase/firestore";
import { Ficha, categoriaDaFicha } from "../lib/helpers";
import { DashboardSkeleton, KpiSkeleton } from "./Skeleton";
import ClientPdfLink from "./ClientPdfLink";
import BotaoFicha from "./BotaoFicha";
import AdminNavigation from "./AdminNavigation";
import CabecalhoSenagraff from "./CabecalhoSenagraff";
import { cartaoPedido, contadorSetor, numeroContador, rotuloContador } from "../lib/estilosSetor";
import { correspondePesquisa, listaDurantePesquisa } from "../lib/pesquisaPedidos";
import NumeroPedido from "./NumeroPedido";
import AvatarPessoa from "./AvatarPessoa";

const db = getFirestore(app);

interface SectorDashboardProps {
  title: string;
  pessoaNome?: string;
  pessoaSetor?: "impressao" | "costura";
  pedidosRecolhidos?: boolean;
  description: string;
  entryCondition: (ficha: Ficha) => boolean;
  pendingCondition: (ficha: Ficha) => boolean;
  completedCondition: (ficha: Ficha) => boolean;
  actionRenderer: (ficha: Ficha) => React.ReactNode;
}

function SectorDashboardContent({
  title,
  pessoaNome,
  pessoaSetor,
  pedidosRecolhidos = true,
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
    return fichas.filter((ficha) => {
      return correspondePesquisa(busca, ficha.cliente, ficha.numeroPedido);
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
    let selecionada = pendentes;
    if (filtroAtivo === "finalizados") selecionada = concluidas;
    if (filtroAtivo === "urgentes") selecionada = pendentes.filter((f) => categoriaDaFicha(f) === "urgentes");
    if (filtroAtivo === "atrasados") selecionada = pendentes.filter((f) => categoriaDaFicha(f) === "atrasados");
    if (filtroAtivo === "noPrazo") selecionada = pendentes.filter((f) => categoriaDaFicha(f) === "noPrazo");
    const pesquisaveis = fichasFiltradas.filter((ficha) => pendingCondition(ficha) || completedCondition(ficha));
    return listaDurantePesquisa(busca, pesquisaveis, selecionada);
  }, [busca, filtroAtivo, fichasFiltradas, pendentes, concluidas, pendingCondition, completedCondition]);

  const cardStyle = (id: string) => {
    const isSelected = filtroAtivo === id;
    const base = `${contadorSetor} cursor-pointer active:scale-[0.98] `;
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

  const renderizarLista = () => (
        <div className="space-y-2">
          {busca.trim() && <p className="text-xs text-zinc-400">Buscando pedidos pendentes e finalizados deste setor.</p>}
          {carregando ? (
            <DashboardSkeleton />
          ) : listaExibida.length > 0 ? (
            listaExibida.map((ficha) => {
              const detalhes = <>
                {!pedidosRecolhidos && <div className="flex items-start justify-between mb-3 gap-2">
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
                </div>}
                {!pedidosRecolhidos && <NumeroPedido ficha={ficha} />}

                {!pedidosRecolhidos && ficha.vendedor && (
                  <p className="text-xs text-zinc-400 mb-1">
                    Vendedor: <span className="text-white font-medium">{ficha.vendedor}</span>
                  </p>
                )}

                {!pedidosRecolhidos && ficha.designer && (
                  <p className="text-xs text-zinc-400 mb-1">
                    Designer: <span className="text-white font-medium">{ficha.designer}</span>
                  </p>
                )}

                {!pedidosRecolhidos && ficha.pedido && (
                  <p className="text-xs text-zinc-400 mb-1">
                    Data Pedido: <span className="text-white font-medium">{ficha.pedido.split("-").reverse().join("/")}</span>
                  </p>
                )}

                {!pedidosRecolhidos && ficha.entrega && (
                  <p className="text-xs text-zinc-400 mb-1.5">
                    Data Entrega: <span className="text-white font-medium">{ficha.entrega.split("-").reverse().join("/")}</span>
                  </p>
                )}

                {ficha.observacao && (
                  <div className="bg-zinc-900/60 rounded-xl p-2.5 mb-3 text-xs text-zinc-400">
                    <span className="font-semibold text-zinc-500 block mb-0.5">Observação:</span>
                    <p className="break-words">{ficha.observacao}</p>
                  </div>
                )}

                {pessoaSetor !== "impressao" && <BotaoFicha pdfLink={ficha.pdfLink} />}
                <div className="mt-2 transition-all duration-200">
                  {busca.trim() && completedCondition(ficha) && !pendingCondition(ficha) && pessoaSetor !== "impressao" ? <p className="text-xs font-semibold text-emerald-400">Finalizado neste setor</p> : actionRenderer(ficha)}
                </div>
              </>;
              if (!pedidosRecolhidos) return <div key={ficha.id} className={cartaoPedido}>{detalhes}</div>;
              const categoria = categoriaDaFicha(ficha);
              return <details key={ficha.id} className="group rounded-xl bg-[#202c3a] px-3 py-2 shadow-md">
                <summary aria-label={`Mostrar ou recolher pedido de ${ficha.cliente || "cliente"}`} className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0 flex-1 break-words text-sm font-bold uppercase leading-tight text-white">{ficha.cliente}</span>
                    {ficha.entrega && (categoria === "urgentes" || categoria === "atrasados") && <span className={`shrink-0 rounded-md px-2 py-0.5 text-[9px] font-extrabold ${categoria === "atrasados" ? "bg-red-600/90 text-white" : "bg-amber-500/90 text-black"}`}>{categoria === "atrasados" ? "ATRASADO" : "URGENTE"}</span>}
                    <Eye size={20} className="shrink-0 text-sky-300 group-open:hidden" aria-hidden="true" /><EyeOff size={20} className="hidden shrink-0 text-sky-300 group-open:block" aria-hidden="true" />
                  </span>
                  <NumeroPedido ficha={ficha} />
                  <span className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 text-xs text-zinc-300">
                    <span className="flex min-w-0 items-start gap-1"><UserRound size={14} className="shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">Vendedor: <strong className="font-medium text-zinc-200">{ficha.vendedor || "—"}</strong></span></span>
                    <span className="flex min-w-0 items-start gap-1"><Palette size={14} className="shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">Designer: <strong className="font-medium text-zinc-200">{ficha.designer || "—"}</strong></span></span>
                    <span className="flex min-w-0 items-start gap-1"><CalendarDays size={14} className="shrink-0" aria-hidden="true" /><span>Pedido: <strong className="font-medium text-zinc-200">{ficha.pedido ? ficha.pedido.split("-").reverse().join("/") : "—"}</strong></span></span>
                    <span className="flex min-w-0 items-start gap-1"><Truck size={14} className="shrink-0" aria-hidden="true" /><span>Entrega: <strong className="font-medium text-zinc-200">{ficha.entrega ? ficha.entrega.split("-").reverse().join("/") : "—"}</strong></span></span>
                  </span>
                </summary>
                <div className="mt-3">{detalhes}</div>
              </details>;
            })
          ) : (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-zinc-400 text-xs">
              {busca
                ? "Nenhum cliente encontrado"
                : "Nenhum pedido aguardando ação deste setor"}
            </div>
          )}
        </div>
  );

  return (
    <main className="min-h-screen bg-slate-800 pb-28 text-white">
      <CabecalhoSenagraff subtitulo={title.split(" — ")[0]} compacto />
      <div className="relative max-w-md mx-auto px-3">
        {/* HEADER */}
        <div className="flex items-center justify-between gap-2 mb-4 mt-2">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => router.push("/fichas")}
              className="shrink-0 flex items-center justify-center rounded-full bg-zinc-900 hover:bg-zinc-800 active:scale-95 transition-all duration-150 text-zinc-300 hover:text-white"
              title="Voltar"
              aria-label="Voltar para pedidos"
            >
              {pessoaNome && pessoaSetor ? <AvatarPessoa nome={pessoaNome} setor={pessoaSetor} /> : <span className="flex h-10 w-10 items-center justify-center"><ArrowLeft size={18} /></span>}
            </button>
            <div className="min-w-0">
              <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
              {pessoaNome && pessoaSetor === "impressao" && <p className="text-xs font-semibold text-zinc-200">{pessoaNome}</p>}
              <p className="text-slate-300 text-xs">{description}</p>
            </div>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 active:scale-95 transition-all duration-150 rounded-full w-10 h-10 shrink-0 flex items-center justify-center text-zinc-400 hover:text-white"
            title="Atualizar"
          >
            <RotateCw size={16} />
          </button>
        </div>

        {pessoaNome && <div aria-hidden="true" className="barra-navegacao-brilho relative mt-5 mb-5 h-px" />}
        {/* PESQUISA */}
        <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-3 mb-4 relative flex items-center gap-2">
          <Search size={16} className="text-zinc-500 ml-1" />
          <input
            type="text"
            aria-label="Pesquisar cliente ou número do pedido"
            placeholder="Pesquisar cliente ou nº do pedido"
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

        {busca.trim() && <div className="mb-3">{renderizarLista()}</div>}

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
              <span className={rotuloContador}>URGENTES</span>
              <strong className={`${numeroContador} text-amber-400`}>{contagem.urgentes}</strong>
            </button>
            <button
              onClick={() => toggleFiltro("atrasados")}
              className={cardStyle("atrasados")}
              aria-pressed={filtroAtivo === "atrasados"}
            >
              <span className={rotuloContador}>ATRASADOS</span>
              <strong className={`${numeroContador} text-red-400`}>{contagem.atrasados}</strong>
            </button>
            <button
              onClick={() => toggleFiltro("noPrazo")}
              className={cardStyle("noPrazo")}
              aria-pressed={filtroAtivo === "noPrazo"}
            >
              <span className={rotuloContador}>NO PRAZO</span>
              <strong className={`${numeroContador} text-blue-400`}>{contagem.noPrazo}</strong>
            </button>
            <button
              onClick={() => toggleFiltro("finalizados")}
              className={cardStyle("finalizados")}
              aria-pressed={filtroAtivo === "finalizados"}
            >
              <span className={rotuloContador}>FINALIZADOS</span>
              <strong className={`${numeroContador} text-green-400`}>{contagem.finalizados}</strong>
            </button>
          </div>
        )}

        <div className={`mb-4 rounded-b-xl border border-t-0 border-zinc-900 bg-zinc-950 p-2 ${carregando ? "mt-1 rounded-t-xl border-t" : ""}`}>
        <button
          onClick={() => setFiltroAtivo(null)}
          aria-pressed={filtroAtivo === null}
          className={`${contadorSetor} w-full cursor-pointer active:scale-[0.99] ${
            filtroAtivo === null
              ? "bg-zinc-800/80 border-zinc-700/60 ring-1 ring-zinc-700/60"
              : "bg-zinc-900 border-zinc-800/80 hover:bg-zinc-800"
          }`}
        >
          <span className={rotuloContador}>TODOS</span>
          <strong className={`${numeroContador} text-white`}>
            {carregando ? "..." : fichasFiltradas.length}
          </strong>
        </button>
        </div>

        {!busca.trim() && renderizarLista()}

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
