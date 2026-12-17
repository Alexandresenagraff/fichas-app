"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ThumbsUp } from "lucide-react";
import { collection, doc, getFirestore, onSnapshot, serverTimestamp, updateDoc, type Timestamp } from "firebase/firestore";
import app from "../../firebase/config";
import AdminNavigation from "../components/AdminNavigation";
import AvatarPessoa from "../components/AvatarPessoa";
import TituloSetor from "../components/TituloSetor";
import AcoesPedido from "../components/AcoesPedido";
import { AcessoNome } from "../components/AcessoIndividual";
import { categoriaDaFicha, etapaDaFicha, ETAPAS, precisaPatch, type Ficha } from "../lib/helpers";

type Recado = { id: string; fichaId?: string; cliente?: string; setor?: string; mensagem?: string; visto?: boolean; resolvido?: boolean; criadoEm?: Timestamp | null; resolvidoEm?: Timestamp | null };
const db = getFirestore(app);

function diasParaEntrega(data: string | undefined, agora: number): number | null {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const [ano, mes, dia] = data.split("-").map(Number);
  const hoje = new Date(agora);
  return Math.round((Date.UTC(ano, mes - 1, dia) - Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86400000);
}

function dataRegistrada(valor?: string): number | null {
  if (!valor) return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/.exec(valor);
  if (m) { const d = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]); return Number.isNaN(d.getTime()) ? null : d.getTime(); }
  const t = Date.parse(valor); return Number.isFinite(t) ? t : null;
}

function inicioEtapa(f: Ficha): { nome: string; data: number } | null {
  let nome = ""; let data: string | undefined;
  if (f.conferencia) { nome = "entrega"; data = f.conferenciaData; }
  else if (f.costuraConcluida && f.controleTransporteCostura === true && !f.retornoCosturaConfirmado) { nome = "recolhimento"; data = f.costuraConcluidaData; }
  else if (f.costuraConcluida && !f.conferencia) { nome = precisaPatch(f) && !f.patchAplicado ? "patch" : "conferência"; data = f.patchAplicado ? f.patchData : f.controleTransporteCostura === true ? f.retornoCosturaData : f.costuraConcluidaData; }
  else if (f.costura) { nome = "costura"; data = f.costuraData; }
  else if (f.corte || (f.prensa && f.destinoCostura === "paulo")) { nome = "envio para costura"; data = f.corte ? f.corteData : f.prensaData; }
  else if (f.prensa) { nome = "corte"; data = f.prensaData; }
  else if (f.impressao) { nome = "prensa"; data = f.impressaoData; }
  else if (f.exportacao) { nome = "impressão"; data = f.exportacaoData; }
  else if (f.alteracaoSolicitada) { nome = "alteração"; data = f.historicoAprovacao?.filter(h => h.tipo === "alteracao").at(-1)?.dataHora; }
  else if (f.arteAprovada) { nome = "exportação"; data = f.historicoAprovacao?.filter(h => h.tipo === "aprovacao").at(-1)?.dataHora; }
  else if (f.arte) { nome = "aprovação"; data = f.arteData; }
  else { nome = "arte"; data = f.vendaData; }
  const inicio = dataRegistrada(data); return inicio === null ? null : { nome, data: inicio };
}

function PedidoLista({ fichas, agora, mostrarTempo = false }: { fichas: Ficha[]; agora?: number; mostrarTempo?: boolean }) {
  if (!fichas.length) return <p className="py-2 text-xs text-slate-400">Nenhum pedido nesta lista.</p>;
  return <ul className="space-y-2">{fichas.map((ficha) => <li key={ficha.id} className="rounded-lg bg-slate-800 p-3 text-xs">
    <div className="mb-1 flex justify-end"><AcoesPedido ficha={ficha} /></div>
    <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-x-2 gap-y-1">
      <Link href={`/fichas?fichaId=${encodeURIComponent(ficha.id || "")}`} className="min-w-0 break-words font-bold text-sky-200 hover:underline">{ficha.cliente || "Cliente não informado"}</Link>
      <p className="min-w-0 break-words text-[10px] text-slate-300"><span className="font-semibold">VENDEDOR:</span> {ficha.vendedor || "Não informado"}</p>
      <p className="min-w-0 break-words text-slate-300">Entrega: {ficha.entrega ? ficha.entrega.split("-").reverse().join("/") : "Não informada"} · {ETAPAS.find((etapa) => etapa.id === etapaDaFicha(ficha))?.label || "EM ACOMPANHAMENTO"}</p>
      <p className="min-w-0 break-words text-[10px] text-slate-300"><span className="font-semibold">DESIGNER:</span> {ficha.designer || "Não informado"}</p>
    </div>
    {mostrarTempo && agora && inicioEtapa(ficha) && <p className="mt-2 text-amber-200">Há {Math.floor((agora - inicioEtapa(ficha)!.data) / 86400000)} dias em {inicioEtapa(ficha)!.nome}.</p>}
  </li>)}</ul>;
}

function ApoioProducaoContent() {
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [recados, setRecados] = useState<Recado[]>([]);
  const [carregandoFichas, setCarregandoFichas] = useState(true);
  const [carregandoRecados, setCarregandoRecados] = useState(true);
  const [erroFichas, setErroFichas] = useState(false);
  const [erroRecados, setErroRecados] = useState(false);
  const [erroAcao, setErroAcao] = useState("");
  const [atualizando, setAtualizando] = useState("");
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    const cancelarFichas = onSnapshot(collection(db, "fichas"), (snapshot) => { setFichas(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Ficha)); setErroFichas(false); setCarregandoFichas(false); }, () => { setErroFichas(true); setCarregandoFichas(false); });
    const cancelarRecados = onSnapshot(collection(db, "recados_producao"), (snapshot) => { setRecados(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Recado).sort((a, b) => (b.criadoEm?.toMillis?.() || 0) - (a.criadoEm?.toMillis?.() || 0))); setErroRecados(false); setCarregandoRecados(false); }, () => { setErroRecados(true); setCarregandoRecados(false); });
    const timer = window.setInterval(() => setAgora(Date.now()), 60000);
    return () => { cancelarFichas(); cancelarRecados(); window.clearInterval(timer); };
  }, []);

  const listas = useMemo(() => {
    const ativas = fichas.filter((ficha) => ficha.venda && !ficha.entregaStatus).sort((a, b) => (a.entrega || "9999-99-99").localeCompare(b.entrega || "9999-99-99"));
    return {
      atrasados: ativas.filter((ficha) => categoriaDaFicha(ficha) === "atrasados"),
      urgentes: ativas.filter((ficha) => categoriaDaFicha(ficha) !== "atrasados" && (categoriaDaFicha(ficha) === "urgentes" || ficha.urgenciaExtrema)),
      proximos: ativas.filter((ficha) => { const dias = diasParaEntrega(ficha.entrega, agora); return dias !== null && dias >= 0 && dias <= 7; }),
      recolhimento: ativas.filter((ficha) => ficha.costuraConcluida && ficha.controleTransporteCostura === true && !ficha.retornoCosturaConfirmado && !ficha.conferencia),
      parados: ativas.filter((ficha) => { const inicio = inicioEtapa(ficha); return inicio !== null && agora - inicio.data >= 3 * 86400000; }),
    };
  }, [fichas, agora]);
  const pendentes = recados.filter((recado) => !recado.resolvido);
  const resolvidos = recados.filter((recado) => { if (!recado.resolvido) return false; const data = recado.resolvidoEm?.toMillis?.() ?? recado.criadoEm?.toMillis?.(); return !data || agora - data < 86400000; });

  async function atualizar(recado: Recado, acao: "visto" | "resolvido") {
    if (atualizando) return;
    if (acao === "resolvido" && !window.confirm(`Marcar o recado de ${recado.cliente || "este pedido"} como resolvido para todos?`)) return;
    setAtualizando(recado.id); setErroAcao("");
    try { await updateDoc(doc(db, "recados_producao", recado.id), acao === "visto" ? { visto: true, vistoEm: serverTimestamp() } : { resolvido: true, resolvidoEm: serverTimestamp() }); }
    catch { setErroAcao("Não foi possível atualizar o recado. Tente novamente."); }
    finally { setAtualizando(""); }
  }

  function exibirRecados(lista: Recado[], historico = false) {
    if (carregandoRecados) return <p className="py-2 text-xs text-slate-400">Carregando recados...</p>;
    if (erroRecados) return <p role="alert" className="py-2 text-xs text-red-300">Não foi possível carregar os recados.</p>;
    if (!lista.length) return <p className="py-2 text-xs text-slate-400">Nenhum recado {historico ? "resolvido recentemente" : "pendente"}.</p>;
    return <ul className="space-y-2">{lista.map((recado) => <li key={recado.id} className="rounded-lg bg-slate-800 p-3 text-xs">
      <p className="font-bold text-white">{recado.fichaId ? <Link className="text-sky-200 hover:underline" href={`/fichas?fichaId=${encodeURIComponent(recado.fichaId)}`}>{recado.cliente || "Pedido"}</Link> : recado.cliente || "Pedido"} <span className="font-normal text-slate-300">· {recado.setor || "Produção"}</span></p>
      <p className="mt-1 whitespace-pre-wrap break-words text-slate-100">{recado.mensagem}</p>
      <p className="mt-1 text-[10px] text-slate-400">{recado.criadoEm?.toDate ? recado.criadoEm.toDate().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Data indisponível"} · {historico ? "Resolvido" : recado.visto ? "Visto" : "Aguardando visualização"}</p>
      {!historico && <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={recado.visto || Boolean(atualizando)} onClick={() => void atualizar(recado, "visto")} className="flex min-h-9 items-center gap-1 rounded-lg border border-sky-400/40 px-3 text-sky-200 disabled:opacity-50"><ThumbsUp size={14} /> {recado.visto ? "Visto" : "Marcar como visto"}</button><button type="button" disabled={Boolean(atualizando)} onClick={() => void atualizar(recado, "resolvido")} className="flex min-h-9 items-center gap-1 rounded-lg border border-emerald-400/40 px-3 text-emerald-200 disabled:opacity-50"><Check size={14} /> Resolvido</button></div>}
    </li>)}</ul>;
  }

  return <main className="min-h-screen bg-slate-800 pb-28 text-white"><TituloSetor nome="APOIO À PRODUÇÃO" /><div className="relative mx-auto max-w-md px-3 pt-7">
    <div className="mt-2 flex items-center gap-3"><Link href="/inicio" aria-label="Voltar ao início" className="rounded-full"><AvatarPessoa nome="DENIS" setor="apoio" /></Link><h1 className="text-xl font-bold">DENIS</h1></div>
    <div aria-hidden="true" className="barra-navegacao-brilho relative mt-5 mb-5 h-px" />
    {erroAcao && <p role="alert" className="mb-2 text-xs text-red-300">{erroAcao}</p>}
    <div className="space-y-2">
      <details open className="rounded-xl bg-zinc-900 p-3"><summary className="cursor-pointer text-xs font-bold">RECADOS PENDENTES ({carregandoRecados ? "..." : erroRecados ? "—" : pendentes.length})</summary><div className="mt-3">{exibirRecados(pendentes)}</div><p className="mt-3 text-[10px] text-slate-400">Visto e Resolvido são compartilhados com os outros setores; o visto não identifica quem leu.</p></details>
      {([{ titulo: "PARADOS HÁ 3 DIAS OU MAIS", lista: listas.parados }, { titulo: "ATRASADOS", lista: listas.atrasados }, { titulo: "URGENTES", lista: listas.urgentes }, { titulo: "ENTREGA NOS PRÓXIMOS 7 DIAS", lista: listas.proximos }, { titulo: "AGUARDANDO RECOLHIMENTO", lista: listas.recolhimento }] as const).map(({ titulo, lista }) => <details key={titulo} className="rounded-xl bg-zinc-900 p-3"><summary className="cursor-pointer text-xs font-bold">{titulo} ({carregandoFichas ? "..." : erroFichas ? "—" : lista.length})</summary><div className="mt-3">{titulo === "PARADOS HÁ 3 DIAS OU MAIS" && <p className="mb-2 text-[10px] text-slate-400">Aviso inicial: 3 dias corridos sem mudança de etapa, incluindo fins de semana. Não comprova que exista um problema; pedidos sem data registrada não aparecem.</p>}{erroFichas ? <p role="alert" className="text-xs text-red-300">Não foi possível carregar os pedidos.</p> : carregandoFichas ? <p className="text-xs text-slate-400">Carregando pedidos...</p> : <PedidoLista fichas={lista} agora={agora} mostrarTempo={titulo === "PARADOS HÁ 3 DIAS OU MAIS"} />}</div></details>)}
      <details className="rounded-xl bg-zinc-900 p-3"><summary className="cursor-pointer text-xs font-bold">RECADOS RESOLVIDOS ({carregandoRecados ? "..." : erroRecados ? "—" : resolvidos.length})</summary><div className="mt-3">{exibirRecados(resolvidos, true)}</div><p className="mt-2 text-[10px] text-slate-400">Recados resolvidos ficam visíveis por 24 horas.</p></details>
    </div><p className="mt-3 text-[10px] text-slate-400">As listas podem incluir o mesmo pedido. Recados pendentes mostram problemas informados.</p>
  </div><AdminNavigation /></main>;
}

export default function ApoioProducao() {
  return <AcessoNome nome="DENIS" setor="apoio"><ApoioProducaoContent /></AcessoNome>;
}
