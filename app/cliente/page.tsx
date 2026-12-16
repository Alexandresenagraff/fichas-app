"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, CheckCircle2, Circle, FileText } from "lucide-react";

import app from "../../firebase/config";
import {
  getFirestore,
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { Ficha, porcentagemPedido, etapaDaFicha } from "../lib/helpers";
import { DashboardSkeleton } from "../components/Skeleton";
import ClientPdfLink from "../components/ClientPdfLink";
import CabecalhoSenagraff from "../components/CabecalhoSenagraff";
import { combinarResultadosCliente } from "../lib/consultaCliente";

const db = getFirestore(app);

function situacaoCliente(pedido: Ficha): { texto: string; indice: number | null } {
  if (pedido.entregaStatus) return { texto: pedido.retirada ? "Disponível para retirada" : pedido.envio ? "Enviado ao destinatário" : "Pedido finalizado", indice: null };
  if (pedido.costuraConcluida && pedido.controleTransporteCostura && !pedido.retornoCosturaConfirmado) return { texto: "Em produção", indice: null };
  const etapa = etapaDaFicha(pedido);
  const situacoes = {
    arteParaCriar: { texto: "Arte em criação", indice: 1 },
    aguardandoAprovacao: { texto: "Arte aguardando aprovação", indice: 1 },
    alteracaoSolicitada: { texto: "Arte em alteração", indice: 1 },
    exportacao: { texto: "Preparando o molde", indice: 2 },
    impressao: { texto: "Aguardando impressão", indice: 3 },
    prensa: { texto: "Aguardando prensagem", indice: 4 },
    corte: { texto: "Aguardando corte", indice: 5 },
    costura: { texto: "Aguardando costura", indice: 6 },
    patch: { texto: "Em produção", indice: null },
    conferencia: { texto: "Aguardando conferência", indice: 7 },
    entrega: { texto: "Aguardando envio ou retirada", indice: 8 },
  };
  const situacao = etapa ? situacoes[etapa] : { texto: "Acompanhando pedido", indice: null };
  return pedido.destinoCostura === "paulo" && situacao.indice !== null && situacao.indice > 5
    ? { ...situacao, indice: situacao.indice - 1 }
    : situacao;
}

export default function Cliente() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const consultaAtual = useRef("");
  const [pedidos, setPedidos] = useState<Ficha[]>([]);
  const [pedidoAberto, setPedidoAberto] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [consultaConcluida, setConsultaConcluida] = useState(false);
  const [erroBusca, setErroBusca] = useState(false);
  const [escolhendoPedido, setEscolhendoPedido] = useState(false);

  const WHATSAPP_NUMERO = "5585991292240";

  function getWhatsAppLink(pedido?: Ficha) {
    const base = `https://wa.me/${WHATSAPP_NUMERO}`;
    const detalhes = pedido
      ? `\n\nPedido: ${pedido.cliente?.trim() || "Não informado"}\nVendedor(a) responsável: ${pedido.vendedor?.trim() || "Não informado"}\nDesigner responsável: ${pedido.designer?.trim() || "Não informado"}`
      : "";
    const messaging = `Olá!\n\nQuero uma informação sobre meu pedido.${detalhes}`;
    return `${base}?text=${encodeURIComponent(messaging)}`;
  }

  useEffect(() => {
    const valor = email.trim();
    if (!valor) return;
    let ativa = true;
    const cancelarConsultas: Array<() => void> = [];
    const timer = window.setTimeout(() => {
    if (!ativa || consultaAtual.current.trim() !== valor) return;
    setCarregando(true);
    setErroBusca(false);
    try {
      const fichasRef = collection(db, "fichas");
      const buscaPorEmail = valor.includes("@");
      const valorDaConsulta = buscaPorEmail ? valor.toLowerCase() : valor;
      const consultas = [query(fichasRef, where("email", "==", valorDaConsulta))];

      // Fichas antigas podem ter recebido o código como número no Firestore.
      // A consulta por texto cobre os cadastros atuais; esta cobre os anteriores sem alterar dados.
      if (!buscaPorEmail && /^\d+$/.test(valor)) {
        const consultaCodigoNumerico = query(
          fichasRef,
          where("email", "==", Number(valor))
        );
        consultas.push(consultaCodigoNumerico);
      }

      const grupos: Array<Array<Ficha & { id: string }> | null> = consultas.map(() => null);
      consultas.forEach((consulta, indice) => {
        const cancelar = onSnapshot(consulta, (snapshot) => {
          if (!ativa || consultaAtual.current.trim() !== valor) return;
          grupos[indice] = snapshot.docs.map((item) => ({ ...item.data() as Ficha, id: item.id }));
          const pedidosEncontrados = combinarResultadosCliente(grupos);
          if (!pedidosEncontrados) return;
          setPedidos(pedidosEncontrados);
          setConsultaConcluida(true);
          setErroBusca(false);
          setCarregando(false);
          if (pedidosEncontrados.length > 0) {
            try { localStorage.setItem("clienteEmail", valor); } catch { /* A consulta não depende do armazenamento local. */ }
          }
        }, (error) => {
          console.error(error);
          if (!ativa || consultaAtual.current.trim() !== valor) return;
          ativa = false;
          cancelarConsultas.forEach((cancelarConsulta) => cancelarConsulta());
          setPedidos([]);
          setErroBusca(true);
          setCarregando(false);
        });
        cancelarConsultas.push(cancelar);
      });
    } catch (error) {
      console.error(error);
      if (ativa && consultaAtual.current.trim() === valor) { setErroBusca(true); setCarregando(false); }
      cancelarConsultas.forEach((cancelarConsulta) => cancelarConsulta());
    }
    }, 600);
    return () => { ativa = false; window.clearTimeout(timer); cancelarConsultas.forEach((cancelarConsulta) => cancelarConsulta()); };
  }, [email]);

  useEffect(() => {
    let emailSalvo: string | null = null;
    try { emailSalvo = localStorage.getItem("clienteEmail"); } catch { /* O cliente pode informar o código manualmente. */ }
    if (emailSalvo) {
      consultaAtual.current = emailSalvo;
      // Restaura o campo com o último identificador informado pelo cliente.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEmail(emailSalvo);
    }
  }, []);

  return (
    <main className="min-h-screen bg-slate-800 text-white">
      <CabecalhoSenagraff subtitulo="ÁREA CLIENTE VIP" compacto visualBlack={false} />
      <div className="relative w-full max-w-2xl mx-auto">
        <div className="px-4 pb-2 pt-4 relative text-white">          <button
            onClick={() => router.push("/")}
            className="absolute top-4 left-4 w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900/80 hover:bg-zinc-800 transition-all active:scale-90 text-white text-lg cursor-pointer"
            title="Voltar"
          >
            <ArrowLeft size={18} />
          </button>

          <h2 className="text-center text-xl sm:text-2xl font-bold mb-1 px-12 tracking-wide">
            Bem vindo!
          </h2>

          <p className="text-center text-blue-200 text-xs mb-3">
            Aqui você acompanha o status do seu pedido 
          </p>

          <div className="flex items-center bg-white rounded-xl px-4 py-3 mb-3 shadow-inner border border-zinc-200/50 max-w-md mx-auto">
            <Search className="text-zinc-400 mr-2.5 flex-shrink-0" size={18} />
            <input
              type="text"
              placeholder="Digite seu código de cliente"
              aria-label="Código de cliente, e-mail ou telefone"
              value={email}
              onChange={(e) => {
                const valor = e.target.value;
                consultaAtual.current = valor;
                setEmail(valor);
                setPedidos([]);
                setPedidoAberto(null);
                setEscolhendoPedido(false);
                setCarregando(false);
                setConsultaConcluida(false);
                setErroBusca(false);
                if (!valor.trim()) { try { localStorage.removeItem("clienteEmail"); } catch { /* Nada impede a limpeza da tela. */ } }
              }}
              className="w-full bg-transparent text-black text-sm outline-none placeholder-zinc-400"
            />
          </div>

        </div>

        <div className="mt-3 px-4 sm:px-6 space-y-3 pb-12">
          {carregando ? (
            <DashboardSkeleton />
          ) : pedidos.length > 0 ? (
            pedidos.map((pedido, index) => (
              <div
                key={pedido.id || index}
className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xs overflow-hidden transition hover:shadow-md duration-200"              >
                <ClientPdfLink
                  pdfLink={pedido.pdfLink}
                  className="block text-lg font-bold mb-2 text-white break-words text-center border-b border-zinc-700 pb-2"
                >
                  {pedido.cliente} - Pedido {index + 1}
                </ClientPdfLink>

                <div className="mb-2 grid grid-cols-2 gap-2 rounded-lg border border-sky-300/20 bg-sky-300/10 px-3 py-2 text-xs">
                  <p className="min-w-0 text-zinc-300"><span>Pedido</span><br /><strong className="text-white">{pedido.pedido ? pedido.pedido.split("-").reverse().join("/") : "-"}</strong></p>
                  <p className="min-w-0"><span className="text-sky-200">Entrega prevista</span><br /><strong className="text-sm text-white">{pedido.entrega ? pedido.entrega.split("-").reverse().join("/") : "Ainda não informada"}</strong></p>
                  {pedido.observacao?.trim() && <p className="col-span-2 whitespace-pre-wrap break-words text-zinc-300"><span className="font-semibold text-sky-200">Observações:</span> {pedido.observacao}</p>}
                </div>
                <div className="mb-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs">
                  <p className="text-blue-200">Situação atual <span aria-hidden="true">—</span> <strong className="uppercase text-white">{situacaoCliente(pedido).texto}</strong></p>
                </div>

                <div className="mb-2 w-full bg-zinc-100 border border-zinc-200/60 rounded-full h-6 overflow-hidden relative" role="progressbar" aria-label="Progresso do pedido" aria-valuemin={0} aria-valuemax={100} aria-valuenow={porcentagemPedido(pedido)}>
                  <div className="h-full flex items-center justify-center font-extrabold text-[10px] text-white transition-all duration-500 ease-out" style={{ width: `${porcentagemPedido(pedido)}%`, background: "linear-gradient(90deg, #eab308 0%, #22c55e 100%)" }} />
                  <div className="absolute inset-0 flex items-center justify-center text-zinc-700 font-extrabold text-[10px]">{porcentagemPedido(pedido)}%</div>
                </div>

              <button
  onClick={() =>
    setPedidoAberto(pedidoAberto === pedido.id ? null : pedido.id || null)
  }
  className={`w-full min-h-11 bg-blue-600 hover:bg-blue-700 hover:scale-[1.01] active:scale-[0.99] text-white font-bold rounded-xl py-2 ${pedidoAberto === pedido.id ? "mb-3" : ""} transition duration-200 shadow-sm text-xs uppercase tracking-wider`}
>
  {pedidoAberto === pedido.id ? "RECOLHER" : "VISUALIZAR PROGRESSO"}
</button>

                {pedidoAberto === pedido.id && (
                  <div className="animate-[slideDown_0.2s_ease-out] space-y-3">
                    <div className="space-y-2 text-xs">
                      {[
                        { key: pedido.venda, label: "COMPRA REALIZADA" },
                        { key: pedido.arte, label: "ARTE/LAYOUT" },
                        { key: pedido.exportacao, label: "APLICAÇÃO NO MOLDE" },
                        { key: pedido.impressao, label: "IMPRESSÃO" },
                        { key: pedido.prensa, label: "PRENSAGEM" },
                        ...(pedido.destinoCostura === "paulo" ? [] : [{ key: pedido.corte, label: "CORTE" }]),
                        { key: pedido.costuraConcluida, label: "COSTURA" },
                        { key: pedido.conferencia, label: "CONFERÊNCIA" },
                        { key: pedido.entregaStatus, label: "ENVIO" },
                      ].map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-3 rounded-xl border-l-4 px-4 py-2 shadow-xs transition-all ${
                            situacaoCliente(pedido).indice === idx
                              ? "border-blue-500 bg-blue-100 text-blue-950"
                              : item.key
                              ? "border-lime-500 bg-lime-50/50 text-lime-800"
                              : "border-zinc-300 bg-zinc-50/50 text-zinc-500"
                          }`}
                        >
                          {item.key ? (
                            <CheckCircle2 size={16} className="text-lime-600 flex-shrink-0" />
                          ) : (
                            <Circle size={16} className="text-zinc-300 flex-shrink-0" />
                          )}
                          <span className="font-semibold tracking-wide">{item.label}</span>
                          {situacaoCliente(pedido).indice === idx && <span className="ml-auto text-[10px] font-bold">ETAPA ATUAL</span>}
                        </div>
                      ))}
                    </div>

                    {pedido.pdfLink && (
                      <div className="mt-5 p-3.5 bg-blue-50 border border-blue-150 rounded-xl text-center shadow-xs">
                        <a
                          href={pedido.pdfLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-blue-700 font-extrabold hover:text-blue-800 transition text-xs tracking-wider"
                        >
                          <FileText size={14} /> VISUALIZAR MOLDE (PDF)
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          ) : (
            erroBusca ? (
              <div role="alert" className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-zinc-400 text-xs">Não foi possível buscar os pedidos. Tente novamente.</div>
            ) : consultaConcluida && email.trim() && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-zinc-400 text-xs">
                Nenhum pedido encontrado. Verifique os dados digitados e tente novamente.
              </div>
            )
          )}
        </div>
      </div>

      {escolhendoPedido && <div role="dialog" aria-label="Escolher pedido para atendimento" className="fixed bottom-24 right-4 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-slate-600 bg-slate-900 p-3 text-white shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold">Sobre qual pedido?</p>
          <button type="button" onClick={() => setEscolhendoPedido(false)} aria-label="Fechar escolha de pedido" className="min-h-10 min-w-10 rounded-lg text-lg text-slate-300 hover:bg-slate-800">×</button>
        </div>
        <div className="mt-1 max-h-48 space-y-1 overflow-y-auto">
          {pedidos.map((pedido, index) => <a key={pedido.id || index} href={getWhatsAppLink(pedido)} target="_blank" rel="noreferrer" onClick={() => setEscolhendoPedido(false)} className="block rounded-lg bg-slate-800 px-3 py-2 text-xs hover:bg-slate-700">
            <span className="font-bold">{pedido.cliente || "Cliente"} — Pedido {index + 1}</span>
            <span className="mt-1 block text-slate-300">Data do pedido: {pedido.pedido ? pedido.pedido.split("-").reverse().join("/") : "não informada"}</span>
          </a>)}
        </div>
      </div>}

      {/* Botão flutuante do WhatsApp */}
      <a
        href={getWhatsAppLink(pedidos.find((pedido) => pedido.id === pedidoAberto) || (pedidos.length === 1 ? pedidos[0] : undefined))}
        target="_blank"
        rel="noreferrer"
        onClick={(event) => {
          if (pedidos.length > 1 && !pedidos.some((pedido) => pedido.id === pedidoAberto)) {
            event.preventDefault();
            setEscolhendoPedido((aberto) => !aberto);
          }
        }}
        className="fixed bottom-6 right-6 w-14 h-14 bg-transparent text-white flex items-center justify-center hover:scale-110 active:scale-95 transition-transform duration-300 z-50 cursor-pointer"
        title="Fale conosco no WhatsApp"
        aria-label="Precisa de ajuda? Fale conosco no WhatsApp"
      >
        <span className="absolute right-full mr-2 whitespace-nowrap rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white shadow-md">Precisa de ajuda?</span>
        <svg viewBox="0 0 24 24" className="h-12 w-12 fill-current drop-shadow-lg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path fill="#25D366" d="M12.012 2c-5.506 0-9.988 4.482-9.988 9.988 0 1.761.46 3.473 1.332 4.978L2 22l5.22-.1.371.365a9.904 9.904 0 004.819 1.22c5.506 0 9.988-4.482 9.988-9.988S17.518 2 12.012 2z" />
          <path d="M12.012 2c-5.506 0-9.988 4.482-9.988 9.988 0 1.761.46 3.473 1.332 4.978L2 22l5.22-.1.371.365a9.904 9.904 0 004.819 1.22c5.506 0 9.988-4.482 9.988-9.988S17.518 2 12.012 2zm0 18.294c-1.579 0-3.13-.424-4.483-1.228l-.322-.19-3.333.65.66-3.256-.208-.33a8.212 8.212 0 01-1.26-4.385c0-4.545 3.7-8.243 8.246-8.243 4.545 0 8.243 3.698 8.243 8.243s-3.698 8.243-8.243 8.243zm4.52-6.168c-.247-.123-1.464-.722-1.692-.805-.228-.083-.394-.123-.56.123-.166.247-.64.805-.785.97-.145.166-.29.186-.537.063a6.762 6.762 0 01-1.99-1.228 7.458 7.458 0 01-1.377-1.714c-.145-.247-.015-.38.109-.503.111-.11.247-.29.37-.435.124-.145.166-.247.247-.413.083-.166.04-.31-.02-.435-.06-.123-.56-1.35-.767-1.85-.2-.486-.403-.42-.56-.42h-.478c-.166 0-.435.062-.663.31-.228.247-.87.848-.87 2.067s.89 2.398.992 2.537c.1.139 1.751 2.674 4.24 3.747.592.256 1.055.408 1.417.523.595.19 1.137.163 1.565.1.478-.07 1.464-.598 1.67-1.176.208-.578.208-1.074.145-1.176-.062-.1-.228-.166-.475-.29z"/>
        </svg>
      </a>
    </main>
  );
}
