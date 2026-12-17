"use client";

import { linkPastaDrive } from "../lib/pastaDrive";

import { useEffect, useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCw, Pencil, Printer, Trash2, Save, X, AlertTriangle, Clock3, CheckCircle2, Search } from "lucide-react";

import app from "../../firebase/config";
import { atribuicaoDoCostureiro, formatarDataHora, categoriaDaFicha, etapaDaFicha, validarAlteracaoEtapa, porcentagemPedido, Ficha, type Costureiro, CategoriaPedido as FiltroPedidos } from "../lib/helpers";
import AdminNavigation from "../components/AdminNavigation";
import CabecalhoSenagraff from "../components/CabecalhoSenagraff";
import AtalhosConsulta from "../components/AtalhosConsulta";
import OlhoPedido from "../components/OlhoPedido";
import { correspondePesquisa } from "../lib/pesquisaPedidos";
import NumeroPedido from "../components/NumeroPedido";
import StatusToggle from "../components/StatusToggle";
import { CardSkeleton } from "../components/Skeleton";
import ClientPdfLink from "../components/ClientPdfLink";

import {
  getFirestore,
  collection,
  getDocs,
  onSnapshot,
  updateDoc,
  deleteDoc,
  doc,
  runTransaction,
  arrayUnion,
} from "firebase/firestore";

const db = getFirestore(app);

function statusAtual(ficha: Ficha): { completed: string; next: string; finalizado?: boolean } {
  if (ficha.entregaStatus) {
    if (ficha.retirada) {
      return { completed: "DISPONÍVEL PARA RETIRADA", next: "PEDIDO FINALIZADO", finalizado: true };
    }
    return { completed: "ENVIADO AO DESTINATÁRIO", next: "PEDIDO FINALIZADO", finalizado: true };
  }
  if (ficha.conferencia) return { completed: "CONFERIDO E EMBALADO", next: "AGUARDANDO ENVIO" };
  if (ficha.patchAplicado) return { completed: "PATCH APLICADO", next: "AGUARDANDO CONFERÊNCIA" };
  if (etapaDaFicha(ficha) === "patch") return { completed: "COSTURA CONCLUÍDA", next: "AGUARDANDO PATCH" };
  if (ficha.costuraConcluida) return { completed: "COSTURA CONCLUÍDA", next: ficha.controleTransporteCostura && !ficha.retornoCosturaConfirmado ? "AGUARDANDO RECOLHIMENTO" : "AGUARDANDO CONFERÊNCIA" };
  if (ficha.costura && ficha.destinoCostura === "paulo") return { completed: "ENVIADO P/ COSTUREIRO(A)", next: "AGUARDANDO COSTURA" };
  if (ficha.corte) return { completed: "CORTADO", next: ficha.costura || ficha.costureiroPaulo || ficha.costureiroCelina ? "AGUARDANDO COSTURA" : "AGUARDANDO ENVIO PARA COSTURA" };
  if (ficha.prensa && ficha.destinoCostura === "paulo") return { completed: "PRENSAGEM CONCLUÍDA", next: "AGUARDANDO ENVIO PARA COSTURA" };
  if (ficha.prensa) return { completed: "PRENSAGEM CONCLUÍDA", next: "AGUARDANDO CORTE" };
  if (ficha.impressao) return { completed: "IMPRESSO", next: "AGUARDANDO PRENSAGEM" };
  if (ficha.exportacao) return { completed: "EXPORTADO", next: "AGUARDANDO IMPRESSÃO" };
  if (ficha.arteAprovada) return { completed: "ARTE APROVADA", next: "AGUARDANDO EXPORTAÇÃO" };
  if (ficha.alteracaoSolicitada) return { completed: "ALTERAÇÃO SOLICITADA", next: "AGUARDANDO ALTERAÇÃO DA ARTE" };
  if (ficha.arte) return { completed: "ARTE CONCLUÍDA", next: "AGUARDANDO APROVAÇÃO" };
  if (ficha.venda) return { completed: "VENDA REALIZADA", next: "AGUARDANDO ARTE" };
  return { completed: "AGUARDANDO VENDA", next: "" };
}

function campoData(campo: string): keyof Ficha | undefined {
  const mapa: Partial<Record<keyof Ficha, keyof Ficha>> = {
    venda: "vendaData",
    arte: "arteData",
    exportacao: "exportacaoData",
    impressao: "impressaoData",
    prensa: "prensaData",
    corte: "corteData",
    costura: "costuraData",
    conferencia: "conferenciaData",
    entregaStatus: "entregaData",
  };
  return mapa[campo as keyof Ficha];
}

const filtros = [
  { id: "urgentes" as const, label: "Urgentes", Icon: AlertTriangle, cor: "text-amber-300" },
  { id: "atrasados" as const, label: "Atrasados", Icon: AlertTriangle, cor: "text-red-300" },
  { id: "noPrazo" as const, label: "No prazo", Icon: Clock3, cor: "text-blue-300" },
  { id: "finalizados" as const, label: "Finalizados", Icon: CheckCircle2, cor: "text-emerald-300" },
];

function HomeContent() {
  const [busca, setBusca] = useState("");
  const [resumoPedidos, setResumoPedidos] = useState<Ficha[]>([]);
  const [filtroAtivo, setFiltroAtivo] = useState<FiltroPedidos | null>(null);
  const [editandoId, setEditandoId] = useState("");
  const [carregando, setCarregando] = useState(true);
  
  const [pedidosAbertos, setPedidosAbertos] = useState<string[]>([]);

  const [editCliente, setEditCliente] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editVendedor, setEditVendedor] = useState("");
  const [editObservacao, setEditObservacao] = useState("");
  const [editPastaDrive, setEditPastaDrive] = useState("");
  const [editDesigner, setEditDesigner] = useState("");
  const [editPedido, setEditPedido] = useState("");
  const [editEntrega, setEditEntrega] = useState("");

  async function carregarResumoPedidos() {
    try {
      const querySnapshot = await getDocs(collection(db, "fichas"));
      const lista: Ficha[] = [];
      querySnapshot.forEach((item) => {
        lista.push({ id: item.id, ...item.data() } as Ficha);
      });
      setResumoPedidos(lista);
    } catch (error) {
      console.error("Erro ao carregar fichas:", error);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    return onSnapshot(collection(db, "fichas"), (snapshot) => {
      setResumoPedidos(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Ficha));
      setCarregando(false);
    }, (error) => {
      console.error("Erro ao carregar fichas:", error);
      setCarregando(false);
    });
  }, []);

  const searchParams = useSearchParams();
  const fichaIdParam = searchParams.get("fichaId");

  function limparFichaDirecionada() {
    if (!fichaIdParam) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("fichaId");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  useEffect(() => {
    if (fichaIdParam && resumoPedidos.length > 0) {
      // Abre a ficha indicada no link de notificação.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPedidosAbertos((prev) =>
        prev.includes(fichaIdParam) ? prev : [...prev, fichaIdParam]
      );

      setTimeout(() => {
        const elemento = document.getElementById(`ficha-${fichaIdParam}`);
        if (elemento) {
          elemento.scrollIntoView({ behavior: "smooth", block: "center" });
          elemento.classList.add("ring-2", "ring-blue-500", "scale-[1.01]");
          setTimeout(() => {
            elemento.classList.remove("ring-2", "ring-blue-500", "scale-[1.01]");
          }, 3000);
        }
      }, 300);
    }
  }, [fichaIdParam, resumoPedidos]);

  // Optimized client-side filtering for fast query feedback and optimized DB reads
  const fichasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (fichaIdParam) return resumoPedidos.filter((ficha) => ficha.id === fichaIdParam);
    
    if (filtroAtivo) {
      return resumoPedidos.filter((ficha) => categoriaDaFicha(ficha) === filtroAtivo);
    }
    
    if (!termo) return [];
    
    return resumoPedidos.filter((ficha) =>
      correspondePesquisa(termo, ficha.cliente, ficha.numeroPedido)
    );
  }, [busca, filtroAtivo, resumoPedidos, fichaIdParam]);

  function selecionarFiltro(filtro: FiltroPedidos) {
    limparFichaDirecionada();
    if (filtroAtivo === filtro) {
      setFiltroAtivo(null);
      return;
    }
    setBusca("");
    setPedidosAbertos([]);
    setFiltroAtivo(filtro);
  }

  async function alterarStatus(id: string, campo: keyof Ficha, valorAtual: boolean) {
    try {
      const fichaRef = doc(db, "fichas", id);
      const campoDataHora = campoData(String(campo));
      const atualizacao: Partial<Ficha> = { [campo]: !valorAtual };
      if (campo === "impressao") Object.assign(atualizacao, { impressoPor: "" });
      if (campo === "entregaStatus" && valorAtual) Object.assign(atualizacao, { envio: false, retirada: false });
      if (campo === "envio" && !valorAtual) Object.assign(atualizacao, { retirada: false });
      if (campo === "retirada" && !valorAtual) Object.assign(atualizacao, { envio: false });
      
      if (campoDataHora) {
        Object.assign(atualizacao, {
          [campoDataHora]: !valorAtual ? formatarDataHora() : "",
        });
      }
      
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(fichaRef);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const atual = snapshot.data() as Ficha;
        if (Boolean(atual[campo]) !== valorAtual) throw new Error("A etapa foi alterada em outra tela. Atualize a lista e tente novamente.");
        const erro = validarAlteracaoEtapa(atual, campo, !valorAtual);
        if (erro) throw new Error(erro);
        transaction.update(fichaRef, atualizacao);
      });

      setResumoPedidos((prev) =>
        prev.map((item) =>
          item.id === id
            ? { 
                ...item, 
                ...atualizacao,
              }
            : item
        )
      );
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Erro ao atualizar");
    }
  }

  async function selecionarCostureiro(id: string, costureiro: Costureiro) {
    const atribuicao = atribuicaoDoCostureiro(costureiro);

    try {
      await updateDoc(doc(db, "fichas", id), atribuicao);
      setResumoPedidos((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...atribuicao } : item))
      );
    } catch (error) {
      console.error(error);
      alert("Erro ao selecionar costureiro(a)");
    }
  }

  async function salvarPdfLink(id: string, link: string) {
    try {
      const fichaRef = doc(db, "fichas", id);
      await updateDoc(fichaRef, { pdfLink: link });

      setResumoPedidos((prev) =>
        prev.map((item) => (item.id === id ? { ...item, pdfLink: link } : item))
      );
      alert("PDF salvo!");
    } catch (error) {
      console.error(error);
      alert("Erro ao salvar PDF");
    }
  }

  async function excluirFicha(id: string) {
    const confirmar = window.confirm("Excluir este pedido? Ele será removido de todos os setores. Esta ação não pode ser desfeita.");
    if (!confirmar) return;

    try {
      await deleteDoc(doc(db, "fichas", id));
      setResumoPedidos((prev) => prev.filter((item) => item.id !== id));
      alert("Ficha excluída com sucesso!");
    } catch (error) {
      console.error(error);
      alert("Erro ao excluir ficha");
    }
  }

  function iniciarEdicao(ficha: Ficha) {
    if (!ficha.id) return;
    setEditandoId(ficha.id);
    setEditCliente(ficha.cliente || "");
    setEditEmail(ficha.email || "");
    setEditVendedor(ficha.vendedor || "");
    setEditObservacao(ficha.observacao || "");
    setEditPastaDrive(ficha.pastaDrive || "");
    setEditDesigner(ficha.designer || "");
    setEditPedido(ficha.pedido || "");
    setEditEntrega(ficha.entrega || "");
  }

  useEffect(() => {
    if (searchParams.get("editar") !== "1" || !fichaIdParam) return;
    const ficha = resumoPedidos.find((item) => item.id === fichaIdParam);
    if (!ficha) return;
    const timer = window.setTimeout(() => {
      iniciarEdicao(ficha);
      const url = new URL(window.location.href);
      url.searchParams.delete("editar");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [searchParams, fichaIdParam, resumoPedidos]);

  async function salvarEdicao() {
    if (editPastaDrive.trim() && !linkPastaDrive(editPastaDrive)) { alert("Cole um link válido do Google Drive, começando com https://drive.google.com/."); return; }
    try {
      const fichaRef = doc(db, "fichas", editandoId);
      const data = {
        cliente: editCliente,
        email: editEmail,
        vendedor: editVendedor,
        observacao: editObservacao,
        pastaDrive: editPastaDrive.trim(),
        designer: editDesigner,
        pedido: editPedido,
        entrega: editEntrega,
      };
      await runTransaction(db, async (transacao) => {
        const snapshot = await transacao.get(fichaRef);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const atual = snapshot.data() as Ficha;
        const nomes = { cliente: "Cliente", email: "Contato / código", vendedor: "Vendedor", observacao: "Observação", pastaDrive: "Pasta do Drive", designer: "Designer", pedido: "Data do pedido", entrega: "Data de entrega" };
        const alteracoes = (Object.keys(data) as (keyof typeof data)[]).filter((campo) => (atual[campo] || "") !== data[campo]).map((campo) => ({ campo: nomes[campo], anterior: atual[campo] || "", novo: data[campo] }));
        if (alteracoes.length) transacao.update(fichaRef, { ...data, historicoEdicoes: arrayUnion({ dataHora: new Date().toISOString(), alteracoes }) });
      });

      setResumoPedidos((prev) =>
        prev.map((item) => (item.id === editandoId ? { ...item, ...data } : item))
      );
      setEditandoId("");
      alert("Alterações salvas!");
    } catch (error) {
      console.error(error);
      alert("Erro ao salvar alterações");
    }
  }

  function alternarPedido(id: string) {
    setPedidosAbertos((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const contagens = useMemo(() => {
    return filtros.reduce(
      (total, filtro) => ({
        ...total,
        [filtro.id]: resumoPedidos.filter(
          (ficha) => categoriaDaFicha(ficha) === filtro.id
        ).length,
      }),
      {} as Record<FiltroPedidos, number>
    );
  }, [resumoPedidos]);

  const renderizarFiltros = () => (
          <div className="grid grid-cols-2 gap-2">
            {filtros.map((filtro) => {
              const ativo = filtroAtivo === filtro.id;
              return (
                <button
                  key={filtro.id}
                  onClick={() => selecionarFiltro(filtro.id)}
                  aria-pressed={ativo}
                  className={`flex min-h-12 items-center gap-2 rounded-xl bg-slate-700 px-3 py-2 text-left transition hover:bg-slate-600 active:scale-[0.98] ${ativo ? "ring-2 ring-blue-300" : ""}`}
                >
                  <filtro.Icon size={16} className={`shrink-0 ${filtro.cor}`} />
                  <span className="min-w-0 text-xs font-semibold text-slate-100">{filtro.label}</span>
                  <span className={`ml-auto text-base font-bold ${filtro.cor}`}>{contagens[filtro.id]}</span>
                </button>
              );
            })}
          </div>
  );

  return (
    <main className="min-h-screen bg-slate-800 pb-28 text-white relative">

      <CabecalhoSenagraff />
      <div className="relative max-w-md mx-auto px-3">
        <div className="flex items-center justify-center mt-5 mb-3 px-1">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">ETAPAS DE PEDIDOS</h1>
        </div>

        {/* PESQUISA */}
        <div className="bg-zinc-900 rounded-2xl shadow-xl px-3 py-1 mb-3">
          <div className="flex items-center gap-2">
            <Search size={16} className="ml-1 shrink-0 text-zinc-500" />
            <input
              type="text"
              aria-label="Pesquisar cliente ou número do pedido"
              placeholder={filtroAtivo ? `Filtro ativo: ${filtros.find(f => f.id === filtroAtivo)?.label}` : "Pesquisar cliente ou nº do pedido"}
              value={busca}
              onChange={(e) => {
                limparFichaDirecionada();
                setBusca(e.target.value);
                setFiltroAtivo(null);
              }}
              className={`min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-white placeholder-zinc-500 outline-none transition-all ${
                filtroAtivo
                  ? "placeholder-blue-300"
                  : ""
              }`}
            />

            <button
              onClick={() => {
                limparFichaDirecionada();
                setBusca("");
                setFiltroAtivo(null);
                carregarResumoPedidos();
              }}
              className="bg-zinc-850 hover:bg-zinc-800 active:scale-95 transition-all duration-150 rounded-xl px-3 text-zinc-400 hover:text-white"
              title="Atualizar pedidos"
            >
              <RotateCw size={15} />
            </button>
          </div>

        </div>

        {!busca.trim() && <div className="mb-4">{renderizarFiltros()}</div>}

        {/* RESULTADOS */}
        {(busca || filtroAtivo || fichaIdParam) && (
          <div className="space-y-3">
            {carregando ? (
              <div className="space-y-3">
                <CardSkeleton />
                <CardSkeleton />
              </div>
            ) : fichasFiltradas.length > 0 ? (
              fichasFiltradas.map((ficha) => {
                if (!ficha.id) return null;
                const isAberto = pedidosAbertos.includes(ficha.id);
                return (
                  <div
                    key={ficha.id}
                    id={`ficha-${ficha.id}`}
                    className="bg-zinc-950 rounded-2xl p-2.5 sm:p-4 shadow-xl"
                  >
                    {/* TOPO */}
                    <div>
                      {/* NOME + LIXEIRA */}
                      <div className="flex flex-wrap justify-between items-start gap-x-3 gap-y-1 mb-1.5 sm:mb-2">
                        <div className="order-1"><OlhoPedido aberto={isAberto} controles={`detalhes-${ficha.id}`} onClick={() => alternarPedido(ficha.id || "")} /></div>
                        {editandoId === ficha.id ? (
                          <input
                            type="text"
                            value={editCliente}
                            onChange={(e) => setEditCliente(e.target.value)}
                            className="order-3 w-full bg-black border border-zinc-700 rounded-xl p-2 text-sm text-white focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 outline-none"
                          />
                        ) : (
                          <div className="order-3 w-full min-w-0">
                            <ClientPdfLink
                              pdfLink={ficha.pdfLink}
                              className="text-base sm:text-lg font-bold break-words leading-tight uppercase text-white"
                            >
                              {ficha.cliente}
                            </ClientPdfLink>
                            <NumeroPedido ficha={ficha} />
                            <div className="flex flex-wrap gap-1.5">
                              {etapaDaFicha(ficha) === "aguardandoAprovacao" && (
                                <span className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-[10px] font-extrabold px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full animate-pulse"></span>
                                  AGUARDANDO APROVAÇÃO
                                </span>
                              )}
                              {etapaDaFicha(ficha) === "alteracaoSolicitada" && (
                                <span className="bg-red-500/10 border border-red-500/30 text-red-400 text-[10px] font-extrabold px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse"></span>
                                  ALTERAÇÃO SOLICITADA
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                        <div className="order-2 ml-auto flex items-center gap-0.5 flex-shrink-0">
                          {editandoId === ficha.id ? <>
                            <button type="button" onClick={salvarEdicao} className="flex min-h-10 items-center gap-1 rounded-lg bg-emerald-700 px-2 text-xs font-bold text-white hover:bg-emerald-600" title="Salvar alterações" aria-label="Salvar alterações">
                              <CheckCircle2 size={18} /> SALVAR
                            </button>
                            <button type="button" onClick={() => setEditandoId("")} className="min-h-10 p-2 text-zinc-400 hover:text-white" title="Cancelar edição" aria-label="Cancelar edição"><X size={18} /></button>
                          </> : <>
                          <AtalhosConsulta ficha={ficha} mostrarValores />
                          <a href={`/comanda?id=${encodeURIComponent(ficha.id)}`} target="_blank" rel="noreferrer" className="text-zinc-500 hover:text-blue-400 active:scale-90 transition-all duration-150 p-1" title="Imprimir comanda" aria-label="Imprimir comanda"><Printer size={18} /></a>
                          <button type="button" onClick={() => iniciarEdicao(ficha)} className="text-zinc-500 hover:text-blue-400 active:scale-90 transition-all duration-150 p-1" title="Editar ficha" aria-label="Editar ficha"><Pencil size={18} /></button>
                          <button
                            onClick={() => excluirFicha(ficha.id || "")}
                            className="text-zinc-500 hover:text-red-500 active:scale-90 transition-all duration-150 p-1"
                            title="Excluir ficha"
                            aria-label="Excluir ficha"
                          >
                            <Trash2 size={18} />
                          </button>
                          </>}
                        </div>
                      </div>

                      {/* DATAS */}
                      <div className="grid grid-cols-2 gap-3 mb-1.5 sm:mb-2">
                        <div>
                          <p className="text-zinc-500 text-[10px] font-bold tracking-wider">
                            PEDIDO:
                          </p>
                          {editandoId === ficha.id ? (
                            <input
                              type="date"
                              value={editPedido}
                              onChange={(e) => setEditPedido(e.target.value)}
                              className="w-full bg-black border border-zinc-700 rounded-xl p-2 text-xs text-white outline-none"
                            />
                          ) : (
                            <p className="text-sm font-semibold text-zinc-300">
                              {ficha.pedido
                                ? ficha.pedido.split("-").reverse().join("/")
                                : "-"}
                            </p>
                          )}
                        </div>

                        <div>
                          <p className="text-zinc-500 text-[10px] font-bold tracking-wider">
                            ENTREGA:
                          </p>
                          {editandoId === ficha.id ? (
                            <input
                              type="date"
                              value={editEntrega}
                              onChange={(e) => setEditEntrega(e.target.value)}
                              className="w-full bg-black border border-zinc-700 rounded-xl p-2 text-xs text-white outline-none"
                            />
                          ) : (
                            <p className="text-sm font-semibold text-zinc-300">
                              {ficha.entrega
                                ? ficha.entrega.split("-").reverse().join("/")
                                : "-"}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs font-semibold ${isAberto ? "mb-2" : ""}`}>
                        <p className="text-lime-400 flex items-center justify-center gap-1.5">
                          <span className="w-1.5 h-1.5 bg-lime-400 rounded-full inline-block animate-pulse"></span>
                          {statusAtual(ficha).completed}
                        </p>
                        {statusAtual(ficha).next && (
                          <p className={statusAtual(ficha).finalizado ? "text-blue-400" : "text-yellow-400"}>
                            {statusAtual(ficha).finalizado ? "🔵" : "🟡"} {statusAtual(ficha).next}
                          </p>
                        )}
                      </div>

                      {isAberto && (
                        <div id={`detalhes-${ficha.id}`} className="animate-[slideDown_0.2s_ease-out] border-t border-zinc-900 pt-3 space-y-2">
                          {/* IDENTIFICAÇÃO DO CLIENTE */}
                          <div>
                            <p className="text-zinc-500 text-[10px] font-bold tracking-wider">
                              Email, Tel ou Cód. Cliente:
                            </p>
                            {editandoId === ficha.id ? (
                              <input
                                type="text"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                className="w-full bg-black border border-zinc-700 rounded-xl p-2 text-xs text-white outline-none"
                              />
                            ) : (
                              <p className="text-sm font-medium text-zinc-300 break-words">
                                {ficha.email || "-"}
                              </p>
                            )}
                          </div>

                          {editandoId === ficha.id && (
                            <div className="flex gap-2 pt-2">
                              <button
                                onClick={salvarEdicao}
                                className="bg-green-600 hover:bg-green-700 transition rounded-xl px-4 py-2 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                              >
                                <Save size={14} /> SALVAR
                              </button>
                              <button
                                onClick={() => setEditandoId("")}
                                className="bg-zinc-800 hover:bg-zinc-700 transition rounded-xl px-4 py-2 text-xs font-bold text-zinc-300 cursor-pointer"
                              >
                                <X size={14} /> CANCELAR
                              </button>
                            </div>
                          )}

                          {/* OBSERVAÇÃO */}
                          {(editandoId === ficha.id || Boolean(ficha.observacao?.trim())) && <div>
                            <p className="text-zinc-500 text-[10px] font-bold tracking-wider">
                              Observação:
                            </p>
                            {editandoId === ficha.id ? (
                              <input
                                type="text"
                                value={editObservacao}
                                onChange={(e) => setEditObservacao(e.target.value)}
                                className="w-full bg-black border border-zinc-700 rounded-xl p-2 text-xs text-white outline-none"
                              />
                            ) : (
                              <p className="text-sm text-zinc-400 break-words">
                                {ficha.observacao || "-"}
                              </p>
                            )}
                          </div>}

                          {/* VENDEDOR + DESIGNER */}
                          {editandoId === ficha.id && <label className="block text-[10px] font-bold text-zinc-500">PASTA DO CLIENTE NO DRIVE<input type="url" value={editPastaDrive} onChange={(e) => setEditPastaDrive(e.target.value)} placeholder="https://drive.google.com/..." className="mt-1 w-full rounded-xl border border-zinc-700 bg-black p-2 text-xs text-white" /></label>}
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-zinc-500 text-[10px] font-bold tracking-wider">
                                VENDEDOR:
                              </p>
                              {editandoId === ficha.id ? (
                                <input
                                  type="text"
                                  value={editVendedor}
                                  onChange={(e) => setEditVendedor(e.target.value)}
                                  className="w-full bg-black border border-zinc-700 rounded-xl p-2 text-xs text-white outline-none"
                                />
                              ) : (
                                <p className="text-sm font-bold uppercase text-zinc-300">
                                  {ficha.vendedor || "-"}
                                </p>
                              )}
                            </div>

                            <div>
                              <p className="text-zinc-500 text-[10px] font-bold tracking-wider">
                                DESIGNER:
                              </p>
                              {editandoId === ficha.id ? (
                                <input
                                  type="text"
                                  value={editDesigner}
                                  onChange={(e) => setEditDesigner(e.target.value)}
                                  className="w-full bg-black border border-zinc-700 rounded-xl p-2 text-xs text-white outline-none"
                                />
                              ) : (
                                <p className="text-sm font-bold text-zinc-300 uppercase">
                                  {ficha.designer || "-"}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* STATUS */}
                    {isAberto && (
                      <div className="flex flex-col gap-2 border-t border-zinc-900 pt-3">
                        {/* BARRA DE PROGRESSO */}
                        {(() => {
                          const porcentagem = porcentagemPedido(ficha);

                          return (
                            <div className="mb-2">
                              <div className="relative w-full h-6 bg-zinc-900 border border-zinc-800 rounded-full overflow-hidden shadow-inner">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{
                                    width: `${porcentagem}%`,
                                    background: "linear-gradient(90deg, #f59e0b, #fbbf24)",
                                  }}
                                />
                                <div className="absolute inset-0 flex items-center justify-center text-white font-extrabold text-[11px] tracking-wider">
                                  {porcentagem}% CONCLUÍDO
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        <div className="space-y-2">
                          <StatusToggle
                            label={ficha.venda ? "VENDA FEITA" : "VENDA"}
                            ativo={!!ficha.venda}
                            data={ficha.vendaData}
                            onClick={() => alterarStatus(ficha.id || "", "venda", !!ficha.venda)}
                          />

                          <StatusToggle
                            label={ficha.arte ? "ARTE CONCLUÍDA" : "ARTE"}
                            ativo={!!ficha.arte}
                            data={ficha.arteData}
                            onClick={() => alterarStatus(ficha.id || "", "arte", !!ficha.arte)}
                          />

                          <div className="space-y-2">
                            <StatusToggle
                              label={ficha.exportacao ? "EXPORTADO" : "EXPORTANDO"}
                              ativo={!!ficha.exportacao}
                              data={ficha.exportacaoData}
                              onClick={() => alterarStatus(ficha.id || "", "exportacao", !!ficha.exportacao)}
                            />

                            {ficha.exportacao && (
                              <div className="ml-4 pl-3 border-l border-zinc-800 space-y-2 animate-[slideDown_0.15s_ease-out]">
                                {ficha.pdfLink ? (
                                  <a
                                    href={ficha.pdfLink}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block bg-indigo-600 hover:bg-indigo-700 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 text-center rounded-xl p-2.5 text-xs font-bold text-white shadow-md"
                                  >
                                    📄 VISUALIZAR FICHA
                                  </a>
                                ) : (
                                  <div className="flex gap-2 items-center">
                                    <input
                                      type="text"
                                      placeholder="Cole o link do PDF aqui"
                                      className="flex-1 bg-black border border-zinc-800 rounded-xl p-2 text-xs text-white outline-none focus:border-zinc-700"
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          salvarPdfLink(ficha.id || "", e.currentTarget.value);
                                        }
                                      }}
                                    />
                                    <button
                                      onClick={(e) => {
                                        const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                                        if (input) salvarPdfLink(ficha.id || "", input.value);
                                      }}
                                      className="bg-indigo-650 hover:bg-indigo-700 hover:scale-105 active:scale-95 text-white text-[10px] font-bold py-2 px-3.5 rounded-lg transition-all"
                                    >
                                      SALVAR
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          <StatusToggle
                            label={ficha.impressao ? "IMPRESSO" : "IMPRESSÃO"}
                            ativo={!!ficha.impressao}
                            data={ficha.impressaoData}
                            onClick={() => alterarStatus(ficha.id || "", "impressao", !!ficha.impressao)}
                          />
                          {ficha.impressao && ficha.impressoPor && <p className="px-2 text-xs text-zinc-400">Impresso por: <span className="font-semibold text-zinc-200">{ficha.impressoPor}</span></p>}
                        </div>

                        <div className="space-y-2">
                          <StatusToggle
                            label={ficha.prensa ? "PRENSAGEM CONCLUÍDA" : "NA PRENSA"}
                            ativo={!!ficha.prensa}
                            data={ficha.prensaData}
                            onClick={() => alterarStatus(ficha.id || "", "prensa", !!ficha.prensa)}
                            disabled
                          />

                          {ficha.destinoCostura === "paulo" ? <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-400">CORTE E COSTURA EXTERNOS — PAULO</div> : <StatusToggle
                            label={ficha.corte ? "CORTADO" : "CORTE"}
                            ativo={!!ficha.corte}
                            data={ficha.corteData}
                            onClick={() => alterarStatus(ficha.id || "", "corte", !!ficha.corte)}
                          />}

                          {ficha.destinoCostura && <p className="px-3 text-[10px] text-zinc-400">Separado na Prensa para: {ficha.destinoCostura === "paulo" ? "Paulo" : "Celina"}</p>}

                          <div className="space-y-2">
                            <StatusToggle
                              label={ficha.costura ? "ENVIADO P/ COSTUREIRO(A)" : "COSTURA"}
                              ativo={!!ficha.costura}
                              data={ficha.costuraData}
                              onClick={() => alterarStatus(ficha.id || "", "costura", !!ficha.costura)}
                              disabled
                            />

                            {ficha.costuraEnviadaPor && <p className="px-3 text-[10px] text-zinc-400">Levado por: {ficha.costuraEnviadaPor}{ficha.costuraData ? ` · ${ficha.costuraData}` : ""}</p>}
                            {ficha.retornoCosturaConfirmado && <p className="px-3 text-[10px] text-zinc-400">Recolhido por: {ficha.retornoCosturaPor || "Não informado"}{ficha.retornoCosturaData ? ` · ${ficha.retornoCosturaData}` : ""}</p>}

                            {ficha.costura && (
                              <div className="ml-4 pl-3 border-l border-zinc-800 space-y-2 animate-[slideDown_0.15s_ease-out]">
                                <p className="text-zinc-500 text-[10px] font-bold tracking-wider pt-1">
                                  COSTUREIRO(A) RESPONSÁVEL:
                                </p>
                                <StatusToggle
                                  label="PAULO"
                                  ativo={!!ficha.costureiroPaulo}
                                  onClick={() => selecionarCostureiro(ficha.id || "", "paulo")}
                                  disabled
                                />

                                <StatusToggle
                                  label="CELINA"
                                  ativo={!!ficha.costureiroCelina}
                                  onClick={() => selecionarCostureiro(ficha.id || "", "celina")}
                                  disabled
                                />

                                {(ficha.costureiroPaulo || ficha.costureiroCelina) && (
                                  <StatusToggle
                                    label={ficha.costuraConcluida ? "COSTURA CONCLUÍDA" : "AGUARDANDO COSTURA"}
                                    ativo={!!ficha.costuraConcluida}
                                    onClick={() => alterarStatus(ficha.id || "", "costuraConcluida", !!ficha.costuraConcluida)}
                                    disabled
                                  />
                                )}
                              </div>
                            )}
                          </div>

                          <StatusToggle
                            label={ficha.conferencia ? "CONFERIDO E EMBALADO" : "CONFERÊNCIA/RECEPÇÃO"}
                            ativo={!!ficha.conferencia}
                            data={ficha.conferenciaData}
                            onClick={() => alterarStatus(ficha.id || "", "conferencia", !!ficha.conferencia)}
                          />

                          <div className="space-y-2">
                            <StatusToggle
                              label={ficha.entregaStatus ? "ENTREGUE" : "ENTREGA"}
                              ativo={!!ficha.entregaStatus}
                              data={ficha.entregaData}
                              onClick={() => alterarStatus(ficha.id || "", "entregaStatus", !!ficha.entregaStatus)}
                            />

                            {ficha.entregaStatus && (
                              <div className="ml-4 pl-3 border-l border-zinc-800 space-y-2 animate-[slideDown_0.15s_ease-out]">
                                <StatusToggle
                                  label="ENVIO"
                                  ativo={!!ficha.envio}
                                  onClick={() => alterarStatus(ficha.id || "", "envio", !!ficha.envio)}
                                />

                                <StatusToggle
                                  label="RETIRADA"
                                  ativo={!!ficha.retirada}
                                  onClick={() => alterarStatus(ficha.id || "", "retirada", !!ficha.retirada)}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="bg-zinc-900 rounded-2xl p-4 text-center text-zinc-400 text-xs">
                {filtroAtivo
                  ? "Nenhum pedido encontrado neste filtro"
                  : "Nenhum cliente encontrado"}
              </div>
            )}
          </div>
        )}
        {busca.trim() && <div className="mt-3">{renderizarFiltros()}</div>}
      </div>
      <AdminNavigation />
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={
      <main className="min-h-screen bg-black p-3 text-white flex items-center justify-center">
        <div className="max-w-md w-full">
          <CardSkeleton />
        </div>
      </main>
    }>
      <HomeContent />
    </Suspense>
  );
}
