"use client";

import { useEffect, useState, Suspense, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, BarChart3, TrendingUp, Calendar, AlertTriangle, Users, Palette, Eye, EyeOff } from "lucide-react";
import type { ReactNode } from "react";
import app from "../../firebase/config";
import { getFirestore, collection, onSnapshot } from "firebase/firestore";
import {
  Ficha,
  etapaDaFicha,
  categoriaDaFicha,
  VENDEDORES,
  DESIGNERS,
  ETAPAS,
} from "../lib/helpers";
import { RelatoriosSkeleton } from "../components/Skeleton";
import AdminNavigation from "../components/AdminNavigation";
import ClientPdfLink from "../components/ClientPdfLink";

const db = getFirestore(app);

function GavetaRelatorio({ titulo, children, className = "" }: { titulo: ReactNode; children: ReactNode; className?: string }) {
  const [aberta, setAberta] = useState(false);
  return <section className={`rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200 ${className}`}>
    <button type="button" onClick={() => setAberta((atual) => !atual)} aria-expanded={aberta} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-xs font-bold">
      <span className="flex items-center gap-2">{titulo}</span>
      {aberta ? <EyeOff size={17} className="shrink-0" aria-label="Recolher" /> : <Eye size={17} className="shrink-0" aria-label="Visualizar" />}
    </button>
    <div hidden={!aberta} className="px-3 pb-3 pt-2">{children}</div>
  </section>;
}

function RelatoriosContent() {
  const router = useRouter();
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [buscaVendedor, setBuscaVendedor] = useState("");
  const [buscaDesigner, setBuscaDesigner] = useState("");
  const [buscaStatus, setBuscaStatus] = useState<string>("todos"); // todos, ativos, finalizados, atrasados, urgentes
  const [buscaFuncao, setBuscaFuncao] = useState<string>("todos");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [mesRecebimento, setMesRecebimento] = useState(() => {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
  });
  const [mesRelatorio, setMesRelatorio] = useState(() => {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
  });
  const [vendedorRelatorio, setVendedorRelatorio] = useState("");

  // Menu States

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "fichas"),
      (snapshot) => {
        const lista: Ficha[] = [];
        snapshot.forEach((item) => {
          lista.push({ id: item.id, ...item.data() } as Ficha);
        });
        setFichas(lista);
        setCarregando(false);
      },
      (error) => {
        console.error("Erro ao carregar fichas:", error);
        setCarregando(false);
      }
    );
    return () => unsubscribe();
  }, []);

  function parseDataHora(campo?: string): Date | null {
    if (!campo) return null;
    const [datePart, timePart] = campo.split(" ");
    if (!datePart) return null;
    const [dia, mes, ano] = datePart.split("/").map(Number);
    const [horas, minutos] = (timePart || "").split(":").map((value) => Number(value) || 0);
    if (!ano || !mes || !dia) return null;
    return new Date(ano, mes - 1, dia, horas, minutos);
  }

  function getDataCampoPorFuncao(funcao: string): keyof Ficha | null {
    switch (funcao) {
      case "comercial":
        return "vendaData";
      case "designer":
        return "arteData";
      case "exportacao":
        return "exportacaoData";
      case "impressao":
        return "impressaoData";
      case "prensa":
        return "prensaData";
      case "corte":
        return "corteData";
      case "costura":
        return "costuraData";
      case "conferencia":
        return "conferenciaData";
      case "entrega":
        return "entregaData";
      default:
        return null;
    }
  }

  function fichaNaFuncao(ficha: Ficha, funcao: string): boolean {
    if (funcao === "todos") return true;
    switch (funcao) {
      case "comercial":
        return ficha.venda === true;
      case "designer":
        return Boolean(ficha.designer);
      case "exportacao":
        return ficha.exportacao === true;
      case "impressao":
        return ficha.impressao === true;
      case "prensa":
        return ficha.prensa === true;
      case "corte":
        return ficha.corte === true;
      case "costura":
        return ficha.costuraConcluida === true || ficha.costura === true;
      case "conferencia":
        return ficha.conferencia === true;
      case "entrega":
        return ficha.entregaStatus === true;
      default:
        return true;
    }
  }

  // Filter Logic memoized for performance optimization
  const fichasFiltradas = useMemo(() => {
    function estaNoPeriodo(ficha: Ficha, funcao: string, inicio: string, fim: string): boolean {
      if (!inicio && !fim) return true;
      const campo = getDataCampoPorFuncao(funcao);
      if (!campo) return true;

      const dataCampo = parseDataHora(ficha[campo] as string);
      if (!dataCampo) return false;

      const inicioDate = inicio ? new Date(inicio) : null;
      const fimDate = fim ? new Date(fim) : null;
      if (inicioDate && dataCampo < inicioDate) return false;
      if (fimDate && dataCampo > fimDate) return false;

      return true;
    }

    return fichas.filter((ficha) => {
      // Vendedor Filter
      if (buscaVendedor && ficha.vendedor !== buscaVendedor) return false;
      // Designer Filter
      if (buscaDesigner && ficha.designer !== buscaDesigner) return false;
      // Status Filter
      if (buscaStatus === "ativos" && ficha.entregaStatus) return false;
      if (buscaStatus === "finalizados" && !ficha.entregaStatus) return false;
      if (buscaStatus === "atrasados" && categoriaDaFicha(ficha) !== "atrasados") return false;
      if (buscaStatus === "urgentes" && categoriaDaFicha(ficha) !== "urgentes") return false;
      // Função Filter
      if (!fichaNaFuncao(ficha, buscaFuncao)) return false;
      // Data Filter
      if (!estaNoPeriodo(ficha, buscaFuncao, dataInicio, dataFim)) return false;

      return true;
    });
  }, [fichas, buscaVendedor, buscaDesigner, buscaStatus, buscaFuncao, dataInicio, dataFim]);

  // Calculate Metrics memoized
  const metricas = useMemo(() => {
    const totalGeral = fichasFiltradas.length;
    const totalAtivas = fichasFiltradas.filter((f) => !f.entregaStatus).length;
    const totalFinalizadas = fichasFiltradas.filter((f) => f.entregaStatus).length;
    const totalAtrasadas = fichasFiltradas.filter((f) => !f.entregaStatus && categoriaDaFicha(f) === "atrasados").length;
    const totalUrgentes = fichasFiltradas.filter((f) => !f.entregaStatus && categoriaDaFicha(f) === "urgentes").length;

    // Distribution by stage
    const estagiosCount: Record<string, number> = {
      arteParaCriar: 0,
      aguardandoAprovacao: 0,
      alteracaoSolicitada: 0,
      exportacao: 0,
      impressao: 0,
      prensa: 0,
      corte: 0,
      costura: 0,
      patch: 0,
      conferencia: 0,
      entrega: 0,
    };

    fichasFiltradas.forEach((ficha) => {
      if (!ficha.entregaStatus) {
        const etapa = etapaDaFicha(ficha);
        if (etapa && etapa in estagiosCount) {
          estagiosCount[etapa]++;
        }
      }
    });

    // Distribution by Seller
    const vendedoresCount: Record<string, number> = {};
    VENDEDORES.forEach((v) => {
      vendedoresCount[v] = fichasFiltradas.filter((f) => f.vendedor === v).length;
    });

    // Distribution by Designer
    const designersCount: Record<string, number> = {};
    DESIGNERS.forEach((d) => {
      designersCount[d] = fichasFiltradas.filter((f) => f.designer === d).length;
    });

    return {
      totalGeral,
      totalAtivas,
      totalFinalizadas,
      totalAtrasadas,
      totalUrgentes,
      estagiosCount,
      vendedoresCount,
      designersCount,
    };
  }, [fichasFiltradas]);

  // Helper to map Stage IDs to Labels
  const getEtapaLabel = (id: string) => {
    const found = ETAPAS.find((e) => e.id === id);
    return found ? found.label : id.toUpperCase();
  };

  return (
    <main className="min-h-screen bg-slate-800 p-3 sm:p-4 pb-28 text-white relative">
      {/* MENU HAMBÚRGUER */}
      <div className="max-w-4xl mx-auto">
        {/* HEADER */}
        <div className="flex items-center gap-3 sm:gap-4 mb-3 sm:mb-4 mt-1 sm:mt-2">
          <button
            onClick={() => router.push("/fichas")}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 active:scale-95 transition-all duration-150 text-zinc-300 hover:text-white"
            title="Voltar para Fichas"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-lg sm:text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-500">
              Painel de Relatórios
            </h1>
            <p className="text-slate-300 text-xs mt-1">Estatísticas e análise das fichas de produção em tempo real</p>
          </div>
        </div>

        <GavetaRelatorio titulo="Relatório mensal para impressão" className="mb-2 sm:mb-3">
          <div className="space-y-3 text-xs">
            <label className="block">Mês<input type="month" value={mesRelatorio} onChange={(e) => setMesRelatorio(e.target.value)} className="mt-1 block w-full max-w-60 rounded-lg bg-black p-2 text-white" /></label>
            <label className="block">Vendedor<select value={vendedorRelatorio} onChange={(e) => setVendedorRelatorio(e.target.value)} className="mt-1 block w-full max-w-60 rounded-lg bg-black p-2 text-white"><option value="">Todos os vendedores</option>{VENDEDORES.map((vendedor) => <option key={vendedor} value={vendedor}>{vendedor}</option>)}</select></label>
            {mesRelatorio && <a href={`/relatorio-comercial?mes=${encodeURIComponent(mesRelatorio)}&vendedor=${encodeURIComponent(vendedorRelatorio)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center rounded-lg bg-blue-600 px-4 font-bold text-white hover:bg-blue-700">Visualizar e imprimir relatório</a>}
          </div>
        </GavetaRelatorio>
        <GavetaRelatorio titulo="Recebimentos por vendedor" className="mb-2 sm:mb-3">
          <p className="mt-1 text-xs text-zinc-400">Valores registrados pela data em que foram recebidos.</p>
          <label className="mt-3 block text-xs text-zinc-400">Mês do recebimento
            <input type="month" value={mesRecebimento} onChange={(e) => setMesRecebimento(e.target.value)} className="mt-1 block w-full max-w-60 rounded-lg bg-black p-2 text-white" />
          </label>
          <div className="mt-2 sm:mt-3 space-y-1 sm:space-y-2 text-xs sm:text-sm">
            {VENDEDORES.map((vendedor) => {
              const total = fichas.filter((ficha) => ficha.vendedor === vendedor).flatMap((ficha) => ficha.pagamentos || []).filter((pagamento) => mesRecebimento && pagamento.data.startsWith(mesRecebimento + "-")).reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0);
              return <p key={vendedor} className="flex justify-between gap-4"><span>{vendedor}</span><strong>{(total / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong></p>;
            })}
          </div>
        </GavetaRelatorio>

        {/* FILTERS */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3 sm:p-4 mb-3 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 shadow-xl">
          <div className="min-w-0">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Vendedor</label>
            <select
              value={buscaVendedor}
              onChange={(e) => setBuscaVendedor(e.target.value)}
              className="w-full bg-black border border-zinc-750 rounded-xl p-2.5 text-xs text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            >
              <option value="">TODOS VENDEDORES</option>
              {VENDEDORES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Designer</label>
            <select
              value={buscaDesigner}
              onChange={(e) => setBuscaDesigner(e.target.value)}
              className="w-full bg-black border border-zinc-750 rounded-xl p-2.5 text-xs text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            >
              <option value="">TODOS DESIGNERS</option>
              {DESIGNERS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Função</label>
            <select
              value={buscaFuncao}
              onChange={(e) => setBuscaFuncao(e.target.value)}
              className="w-full bg-black border border-zinc-750 rounded-xl p-2.5 text-xs text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            >
              <option value="todos">TODAS AS FUNÇÕES</option>
              <option value="comercial">Comercial</option>
              <option value="designer">Designer</option>
              <option value="exportacao">Exportação</option>
              <option value="impressao">Impressão</option>
              <option value="prensa">Prensa</option>
              <option value="corte">Corte</option>
              <option value="costura">Costura</option>
              <option value="conferencia">Conferência</option>
              <option value="entrega">Entrega</option>
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Status / Prazo</label>
            <select
              value={buscaStatus}
              onChange={(e) => setBuscaStatus(e.target.value)}
              className="w-full bg-black border border-zinc-750 rounded-xl p-2.5 text-xs text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            >
              <option value="todos">TODAS AS FICHAS</option>
              <option value="ativos">APENAS EM PRODUÇÃO</option>
              <option value="finalizados">APENAS FINALIZADOS</option>
              <option value="atrasados">ATRASADOS</option>
              <option value="urgentes">URGENTES (PRAZO ≤ 12 DIAS)</option>
            </select>
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3 sm:p-4 mb-3 grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3 shadow-xl">
          <div className="min-w-0">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Data início</label>
            <input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="w-full bg-black border border-zinc-750 rounded-xl p-2.5 text-xs text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Data fim</label>
            <input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="w-full bg-black border border-zinc-750 rounded-xl p-2.5 text-xs text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="col-span-2 sm:col-span-1 flex items-end justify-end">
            <button
              type="button"
              onClick={() => {
                setBuscaFuncao("todos");
                setDataInicio("");
                setDataFim("");
              }}
              className="w-full bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white hover:border-zinc-600 rounded-xl py-2.5 text-xs font-semibold transition-all duration-200"
            >
              Limpar período
            </button>
          </div>
        </div>

        {/* LOADING INDICATOR / SKELETON */}
        {carregando ? (
          <RelatoriosSkeleton />
        ) : (
          <>
            {/* KPI CARDS */}
            <div className="grid grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3 mb-3 [&>div]:p-2 sm:[&>div]:p-4 [&>div>p:nth-child(2)]:text-xl sm:[&>div>p:nth-child(2)]:text-3xl">
              <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 text-center shadow-md transition hover:border-zinc-800">
                <p className="text-[10px] text-zinc-500 font-bold tracking-wider uppercase mb-1 flex items-center justify-center gap-1">
                  <BarChart3 size={11} className="text-zinc-500" /> Geral
                </p>
                <p className="text-3xl font-extrabold text-white">{metricas.totalGeral}</p>
                <p className="text-[9px] text-zinc-500 mt-1 font-medium">Fichas Filtradas</p>
              </div>

              <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 text-center shadow-md transition hover:border-zinc-800">
                <p className="text-[10px] text-blue-400 font-bold tracking-wider uppercase mb-1 flex items-center justify-center gap-1">
                  <TrendingUp size={11} className="text-blue-400 animate-pulse" /> Ativas
                </p>
                <p className="text-3xl font-extrabold text-blue-400">{metricas.totalAtivas}</p>
                <p className="text-[9px] text-zinc-500 mt-1 font-medium">No Fluxo Geral</p>
              </div>

              <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 text-center shadow-md transition hover:border-zinc-800">
                <p className="text-[10px] text-green-400 font-bold tracking-wider uppercase mb-1 flex items-center justify-center gap-1">
                  <Calendar size={11} className="text-green-400" /> Prontas
                </p>
                <p className="text-3xl font-extrabold text-green-400">{metricas.totalFinalizadas}</p>
                <p className="text-[9px] text-zinc-500 mt-1 font-medium">Finalizadas</p>
              </div>

              <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 text-center shadow-md transition hover:border-zinc-800">
                <p className="text-[10px] text-red-400 font-bold tracking-wider uppercase mb-1 flex items-center justify-center gap-1">
                  <AlertTriangle size={11} className="text-red-400" /> Atrasadas
                </p>
                <p className="text-3xl font-extrabold text-red-400">{metricas.totalAtrasadas}</p>
                <p className="text-[9px] text-zinc-500 mt-1 font-medium">Vencidas</p>
              </div>

              <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 text-center shadow-md transition hover:border-zinc-800">
                <p className="text-[10px] text-orange-400 font-bold tracking-wider uppercase mb-1 flex items-center justify-center gap-1">
                  <AlertTriangle size={11} className="text-orange-400" /> Urgentes
                </p>
                <p className="text-3xl font-extrabold text-orange-400">{metricas.totalUrgentes}</p>
                <p className="text-[9px] text-zinc-500 mt-1 font-medium">Prazo Curto</p>
              </div>
            </div>

            {/* PIPELINE / STAGES DISTRIBUTION */}
            <GavetaRelatorio className="mb-3" titulo={<><TrendingUp size={16} className="shrink-0 text-indigo-400" /> Distribuição no Fluxo de Produção (Fichas Ativas)</>}>
              <div className="space-y-2 sm:space-y-4">
                {Object.entries(metricas.estagiosCount).map(([id, count]) => {
                  const percent = metricas.totalAtivas > 0 ? (count / metricas.totalAtivas) * 100 : 0;
                  return (
                    <div key={id} className="flex items-center justify-between gap-2">
                      <div className="w-2/5 sm:w-1/3 flex items-center justify-start">
                        <span className="text-[10px] sm:text-xs font-semibold text-zinc-300">{getEtapaLabel(id)}</span>
                      </div>
                      <div className="min-w-0 flex-1 flex items-center gap-2 sm:gap-3">
                        <div className="w-full bg-zinc-800/80 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-blue-500 to-indigo-600 h-full rounded-full transition-all duration-500 ease-out"
                            style={{ width: `${percent}%` }}
                          ></div>
                        </div>
                        <span className="shrink-0 whitespace-nowrap text-xs font-bold text-zinc-400 min-w-8 text-right">
                          {count} <span className="text-[10px] text-zinc-500 font-normal">({Math.round(percent)}%)</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </GavetaRelatorio>

            {/* SELLER AND DESIGNER METRICS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              {/* BY SELLER */}
              <GavetaRelatorio titulo={<><Users size={15} className="text-blue-400" /> Fichas por Vendedor</>}>
                <div className="space-y-2 sm:space-y-3.5">
                  {Object.entries(metricas.vendedoresCount)
                    .sort((a, b) => b[1] - a[1])
                    .map(([vendedor, count]) => {
                      const percent = metricas.totalGeral > 0 ? (count / metricas.totalGeral) * 100 : 0;
                      if (count === 0) return null;
                      return (
                        <div key={vendedor} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-zinc-300">{vendedor}</span>
                            <span className="font-bold text-zinc-500">{count} pedidos <span className="font-normal text-[10px]">({Math.round(percent)}%)</span></span>
                          </div>
                          <div className="w-full bg-zinc-800/60 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-blue-500 h-full rounded-full transition-all duration-500"
                              style={{ width: `${percent}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  {metricas.totalGeral === 0 && <p className="text-xs text-zinc-500 text-center py-4">Nenhum dado disponível</p>}
                </div>
              </GavetaRelatorio>

              {/* BY DESIGNER */}
              <GavetaRelatorio titulo={<><Palette size={15} className="text-indigo-400" /> Fichas por Designer</>}>
                <div className="space-y-2 sm:space-y-3.5">
                  {Object.entries(metricas.designersCount)
                    .sort((a, b) => b[1] - a[1])
                    .map(([designer, count]) => {
                      const percent = metricas.totalGeral > 0 ? (count / metricas.totalGeral) * 100 : 0;
                      if (count === 0) return null;
                      return (
                        <div key={designer} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-zinc-300">{designer}</span>
                            <span className="font-bold text-zinc-500">{count} pedidos <span className="font-normal text-[10px]">({Math.round(percent)}%)</span></span>
                          </div>
                          <div className="w-full bg-zinc-800/60 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                              style={{ width: `${percent}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  {metricas.totalGeral === 0 && <p className="text-xs text-zinc-500 text-center py-4">Nenhum dado disponível</p>}
                </div>
              </GavetaRelatorio>
            </div>

            {/* DETAILED LIST OF FILTERED ORDERS */}
            <GavetaRelatorio titulo={`Detalhamento dos Pedidos (${fichasFiltradas.length})`}>
              <div className="space-y-2 sm:hidden">
                {fichasFiltradas.map((ficha) => {
                  const categoria = categoriaDaFicha(ficha);
                  const rotulos = { atrasados: "ATRASADO", urgentes: "URGENTE", noPrazo: "NO PRAZO", finalizados: "FINALIZADO" };
                  const cores = { atrasados: "text-red-400", urgentes: "text-orange-400", noPrazo: "text-blue-400", finalizados: "text-green-400" };
                  return <article key={ficha.id} className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-2 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-1">
                      <ClientPdfLink pdfLink={ficha.pdfLink} className="font-bold uppercase text-white break-words">{ficha.cliente}</ClientPdfLink>
                      <span className={`font-bold ${cores[categoria]}`}>{rotulos[categoria]}</span>
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-zinc-300">
                      <div><dt className="text-zinc-500">Vendedor</dt><dd className="break-words">{ficha.vendedor || "N/A"}</dd></div>
                      <div><dt className="text-zinc-500">Designer</dt><dd className="break-words">{ficha.designer || "N/A"}</dd></div>
                      <div><dt className="text-zinc-500">Entrega</dt><dd>{ficha.entrega ? ficha.entrega.split("-").reverse().join("/") : "Não informada"}</dd></div>
                      <div><dt className="text-zinc-500">Etapa atual</dt><dd>{ficha.entregaStatus ? "Finalizado" : getEtapaLabel(etapaDaFicha(ficha) || "")}</dd></div>
                    </dl>
                  </article>;
                })}
                {fichasFiltradas.length === 0 && <p className="py-4 text-center text-xs text-zinc-500">Nenhum pedido atende aos filtros selecionados.</p>}
              </div>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-500 font-bold uppercase tracking-wider">
                      <th className="py-3 px-2">Cliente</th>
                      <th className="py-3 px-2">Vendedor</th>
                      <th className="py-3 px-2">Designer</th>
                      <th className="py-3 px-2">Entrega</th>
                      <th className="py-3 px-2">Etapa Atual</th>
                      <th className="py-3 px-2 text-right">Prazo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/40">
                    {fichasFiltradas.map((ficha) => {
                      const etapa = ficha.entregaStatus ? "Finalizado" : getEtapaLabel(etapaDaFicha(ficha) || "");
                      const categoria = categoriaDaFicha(ficha);
                      const entregaFmt = ficha.entrega
                        ? ficha.entrega.split("-").reverse().join("/")
                        : "Não informada";

                      return (
                        <tr key={ficha.id} className="hover:bg-zinc-950/40 transition-colors duration-150">
                          <td className="py-3.5 px-2">
                            <ClientPdfLink
                              pdfLink={ficha.pdfLink}
                              className="font-extrabold text-white uppercase"
                            >
                              {ficha.cliente}
                            </ClientPdfLink>
                          </td>
                          <td className="py-3.5 px-2 text-zinc-300 font-medium">{ficha.vendedor || "N/A"}</td>
                          <td className="py-3.5 px-2 text-zinc-300 font-medium">{ficha.designer || "N/A"}</td>
                          <td className="py-3.5 px-2 text-zinc-400">{entregaFmt}</td>
                          <td className="py-3.5 px-2">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[9px] font-extrabold tracking-wider border ${
                                ficha.entregaStatus
                                  ? "bg-green-950/30 text-green-400 border-green-900/50"
                                  : "bg-zinc-850 text-zinc-300 border-zinc-850"
                              }`}
                            >
                              {etapa}
                            </span>
                          </td>
                          <td className="py-3.5 px-2 text-right">
                            {categoria === "atrasados" && (
                              <span className="bg-red-950/30 text-red-400 border border-red-900/50 px-2 py-0.5 rounded-md font-bold text-[10px]">
                                ATRASADO
                              </span>
                            )}
                            {categoria === "urgentes" && (
                              <span className="bg-orange-950/30 text-orange-400 border border-orange-900/50 px-2 py-0.5 rounded-md font-bold text-[10px]">
                                URGENTE
                              </span>
                            )}
                            {categoria === "noPrazo" && (
                              <span className="bg-blue-950/30 text-blue-400 border border-blue-900/50 px-2 py-0.5 rounded-md font-bold text-[10px]">
                                NO PRAZO
                              </span>
                            )}
                            {categoria === "finalizados" && (
                              <span className="bg-green-950/30 text-green-400 border border-green-900/50 px-2 py-0.5 rounded-md font-bold text-[10px]">
                                FINALIZADO
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {fichasFiltradas.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-zinc-500 font-medium">
                          Nenhum pedido atende aos filtros selecionados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </GavetaRelatorio>
          </>
        )}
      </div>
      <AdminNavigation />
    </main>
  );
}

export default function Relatorios() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-black text-white p-4">
          <div className="max-w-4xl mx-auto text-center mt-12">
            <span className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mr-3"></span>
            Carregando página...
          </div>
        </main>
      }
    >
      <RelatoriosContent />
    </Suspense>
  );
}
