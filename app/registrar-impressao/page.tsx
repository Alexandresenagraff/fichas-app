"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { doc, getFirestore, onSnapshot, runTransaction } from "firebase/firestore";
import { CheckCircle2, ClipboardCheck } from "lucide-react";
import app from "../../firebase/config";
import { AcessoNome } from "../components/AcessoIndividual";
import { atribuicaoDoCostureiro, formatarDataHora, materialProntoParaEnvioCostura, precisaPatch, prontoParaConferencia, prontoParaPatch, type Costureiro, type Ficha } from "../lib/helpers";
import { erroConclusaoConferencia, erroConclusaoEntrega } from "../lib/validarConclusao";

type Etapa = "impressao" | "prensa" | "corte" | "envioCostura" | "costura" | "recolhimento" | "patch" | "conferencia" | "entrega";
const titulos: Record<Etapa, string> = { impressao: "Impressão", prensa: "Prensa", corte: "Corte", envioCostura: "Envio para costura", costura: "Costura", recolhimento: "Recolhimento da costura", patch: "Aplicação de patch", conferencia: "Conferência", entrega: "Entrega ou retirada" };
const db = getFirestore(app);

// Não identifica o setor apenas pelo QR: a situação é verificada novamente ao salvar.
function etapaAtual(f: Ficha): Etapa | null {
  if (f.entregaStatus || !f.exportacao) return null;
  if (!f.impressao) return "impressao";
  if (!f.prensa) return "prensa";
  if (!materialProntoParaEnvioCostura(f)) return "corte";
  if (!f.costuraConcluida && (!f.costureiroPaulo && !f.costureiroCelina || (f.controleTransporteCostura === true && !f.costura))) return "envioCostura";
  if (!f.costuraConcluida) return "costura";
  if (f.controleTransporteCostura === true && !f.retornoCosturaConfirmado && !f.conferencia) return "recolhimento";
  if (precisaPatch(f) && !f.patchAplicado && !f.conferencia) return "patch";
  if (!f.conferencia) return "conferencia";
  return "entrega";
}

function RegistrarEtapa() {
  const id = useSearchParams().get("id") || "";
  const [resultado, setResultado] = useState<{ id: string; ficha: Ficha | null; erro?: boolean } | null>(null);
  const [etapaSelecionada, setEtapaSelecionada] = useState<Etapa | null>(null);
  const [nome, setNome] = useState("");
  const [destino, setDestino] = useState<Costureiro | "">("");
  const [modo, setModo] = useState<"envio" | "retirada" | "">("");
  const [salvando, setSalvando] = useState(false);
  const [concluido, setConcluido] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!id || id.includes("/") || id === "." || id === "..") return;
    return onSnapshot(doc(db, "fichas", id), snapshot => setResultado({ id, ficha: snapshot.exists() ? { ...snapshot.data() as Ficha, id: snapshot.id } : null }), () => setResultado({ id, ficha: null, erro: true }));
  }, [id]);

  function voltar() { setEtapaSelecionada(null); setNome(""); setDestino(""); setModo(""); setErro(""); }

  async function confirmar() {
    if (!etapaSelecionada || !nome.trim() || salvando) return;
    const etapa = etapaSelecionada;
    setSalvando(true); setErro("");
    try {
      await runTransaction(db, async transacao => {
        const ref = doc(db, "fichas", id);
        const snapshot = await transacao.get(ref);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado.");
        const f = snapshot.data() as Ficha;
        if (etapaAtual(f) !== etapa) throw new Error("A etapa do pedido mudou. Volte e confira a situação atual.");
        const data = formatarDataHora();
        const pessoa = nome.trim();
        let dados: Record<string, unknown>;
        switch (etapa) {
          case "impressao":
            if (pessoa !== "ÍCARO" && pessoa !== "CÉSAR") throw new Error("Escolha o impressor.");
            dados = { impressao: true, impressaoData: data, impressoPor: pessoa }; break;
          case "prensa":
            if (destino !== "paulo" && destino !== "celina") throw new Error("Escolha o destino da costura.");
            dados = { prensa: true, prensaData: data, prensaPor: pessoa, destinoCostura: destino, controleTransporteCostura: true }; break;
          case "corte":
            if (!f.prensa || f.destinoCostura === "paulo" || f.corte) throw new Error("Este pedido não está aguardando corte na empresa.");
            dados = { corte: true, corteData: data, cortePor: pessoa }; break;
          case "envioCostura": {
            const escolhido = f.destinoCostura || destino;
            if ((escolhido !== "paulo" && escolhido !== "celina") || !materialProntoParaEnvioCostura(f) || f.costureiroPaulo || f.costureiroCelina || f.costuraConcluida) throw new Error("Não foi possível confirmar o envio. Confira o pedido no setor de envio para costura.");
            dados = { ...atribuicaoDoCostureiro(escolhido), costura: true, costuraData: data, costuraEnviadaPor: pessoa, controleTransporteCostura: true, retornoCosturaConfirmado: false }; break;
          }
          case "costura":
            if ((pessoa === "PAULO" && !f.costureiroPaulo) || (pessoa === "CELINA" && !f.costureiroCelina) || (pessoa !== "PAULO" && pessoa !== "CELINA") || !materialProntoParaEnvioCostura(f) || (f.controleTransporteCostura === true && !f.costura)) throw new Error("O pedido não foi entregue a este costureiro.");
            dados = { costura: true, costuraConcluida: true, costuraConcluidaData: data, controleTransporteCostura: true, retornoCosturaConfirmado: false }; break;
          case "recolhimento":
            if (!f.costuraConcluida || f.controleTransporteCostura !== true || f.retornoCosturaConfirmado || f.conferencia) throw new Error("Este pedido não está aguardando recolhimento.");
            dados = { retornoCosturaConfirmado: true, retornoCosturaPor: pessoa, retornoCosturaData: data }; break;
          case "patch":
            if (!prontoParaPatch(f) || f.patchAplicado || f.conferencia || f.entregaStatus) throw new Error("Este pedido não está aguardando aplicação de patch.");
            dados = { patchAplicado: true, patchData: data, patchPor: pessoa }; break;
          case "conferencia": {
            const aviso = erroConclusaoConferencia(f.conferencia, f.entregaStatus, prontoParaConferencia(f));
            if (aviso) throw new Error(aviso);
            dados = { conferencia: true, conferenciaData: data, conferenciaPor: pessoa }; break;
          }
          case "entrega": {
            const aviso = erroConclusaoEntrega(f.conferencia, f.entregaStatus);
            if (aviso) throw new Error(aviso);
            if (modo !== "envio" && modo !== "retirada") throw new Error("Escolha envio ou retirada.");
            dados = { entregaStatus: true, envio: modo === "envio", retirada: modo === "retirada", entregaData: data, entregaPor: pessoa }; break;
          }
        }
        transacao.update(ref, dados);
      });
      setConcluido(titulos[etapa]);
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível registrar. Tente novamente."); }
    finally { setSalvando(false); }
  }

  const moldura = (conteudo: ReactNode) => <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-5 py-10 text-white"><section className="w-full max-w-md rounded-3xl bg-zinc-900 p-6 shadow-xl">{conteudo}</section></main>;
  if (!id || id.includes("/") || id === "." || id === "..") return moldura(<p>Pedido não informado ou QR Code inválido.</p>);
  if (!resultado || resultado.id !== id) return moldura(<p>Carregando pedido...</p>);
  if (!resultado.ficha) return moldura(<p>{resultado.erro ? "Não foi possível carregar o pedido. Confira sua conexão." : "Pedido não encontrado."}</p>);
  const ficha = resultado.ficha;
  const atual = etapaAtual(ficha);
  const nomeCostureiro = ficha.costureiroPaulo ? "PAULO" : ficha.costureiroCelina ? "CELINA" : "";
  const precisaAcesso = etapaSelecionada === "impressao" || etapaSelecionada === "costura";
  const pronto = Boolean(nome.trim() && (etapaSelecionada !== "prensa" || destino) && (etapaSelecionada !== "envioCostura" || ficha.destinoCostura || destino) && (etapaSelecionada !== "entrega" || modo));
  const botao = "min-h-12 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-40";
  const conteudo = <>
    <div className="flex items-center gap-3 text-sky-300"><ClipboardCheck size={22} /><p className="text-xs font-bold tracking-widest">REGISTRAR ETAPA</p></div>
    <h1 className="mt-5 break-words text-xl font-bold">{ficha.cliente || "Cliente não informado"}</h1>
    {ficha.numeroPedido && <p className="mt-1 text-sm text-zinc-400">Pedido nº {ficha.numeroPedido}</p>}
    {concluido ? <div role="status" className="mt-6 rounded-2xl bg-emerald-950/60 p-4 text-emerald-200"><CheckCircle2 className="mb-2" size={24} /><p className="font-semibold">Etapa registrada!</p><p className="mt-1 text-sm">{concluido} · {nome}</p></div> : !atual ? <p className="mt-6 rounded-xl bg-zinc-800 p-4 text-sm text-zinc-200">{ficha.entregaStatus ? "Este pedido já foi finalizado." : "Este pedido ainda não chegou à impressão. Acompanhe as etapas no app."}</p> : !etapaSelecionada ? <>
      <p className="mt-6 rounded-xl bg-blue-950/60 p-4 text-sm text-blue-100">Etapa atual: <strong>{titulos[atual]}</strong></p>
      <p className="mt-4 text-sm text-zinc-300">Você está realizando essa etapa?</p>
      <button type="button" onClick={() => setEtapaSelecionada(atual)} className={`${botao} mt-3 w-full`}>SIM, CONTINUAR</button>
      <p className="mt-3 text-xs text-zinc-400">Se não for sua etapa, não confirme. Nenhuma alteração será feita.</p>
    </> : etapaSelecionada !== atual && !salvando ? <><p role="alert" className="mt-6 text-amber-200">A situação do pedido mudou. Confira a etapa atual antes de continuar.</p><button type="button" onClick={voltar} className={`${botao} mt-4 w-full`}>VOLTAR</button></> : <>
      <p className="mt-5 text-sm text-blue-200">Etapa: <strong>{titulos[etapaSelecionada]}</strong></p>
      {etapaSelecionada === "impressao" && !nome && <><p className="mt-4 text-sm text-zinc-300">Quem imprimiu este pedido?</p><div className="mt-3 grid grid-cols-2 gap-3">{["ÍCARO", "CÉSAR"].map(p => <button key={p} type="button" onClick={() => setNome(p)} className={botao}>{p}</button>)}</div></>}
      {etapaSelecionada === "costura" && !nome && <><p className="mt-4 text-sm text-zinc-300">Costureiro responsável: <strong>{nomeCostureiro || "não informado"}</strong></p>{nomeCostureiro && <button type="button" onClick={() => setNome(nomeCostureiro)} className={`${botao} mt-3 w-full`}>SOU {nomeCostureiro}</button>}</>}
      {!precisaAcesso && <label className="mt-4 block text-sm text-zinc-300">{etapaSelecionada === "envioCostura" ? "Quem levou o material?" : etapaSelecionada === "recolhimento" ? "Quem recolheu o material?" : "Quem está realizando esta etapa?"}<input value={nome} onChange={e => setNome(e.target.value)} maxLength={100} placeholder="Digite seu nome" className="mt-2 min-h-12 w-full rounded-xl bg-black px-3 text-white" /></label>}
      {(etapaSelecionada === "prensa" || (etapaSelecionada === "envioCostura" && !ficha.destinoCostura)) && <label className="mt-4 block text-sm text-zinc-300">Destino da costura<select value={destino} onChange={e => setDestino(e.target.value as Costureiro | "")} className="mt-2 min-h-12 w-full rounded-xl bg-black px-3 text-white"><option value="">Selecione</option><option value="paulo">Paulo — corte e costura externos</option><option value="celina">Celina — corte na empresa</option></select></label>}
      {etapaSelecionada === "envioCostura" && ficha.destinoCostura && <p className="mt-4 text-sm">Destino: <strong>{ficha.destinoCostura === "paulo" ? "Paulo" : "Celina"}</strong></p>}
      {etapaSelecionada === "entrega" && <label className="mt-4 block text-sm text-zinc-300">Tipo de entrega<select value={modo} onChange={e => setModo(e.target.value as "envio" | "retirada" | "")} className="mt-2 min-h-12 w-full rounded-xl bg-black px-3 text-white"><option value="">Selecione</option><option value="envio">Envio</option><option value="retirada">Retirada</option></select></label>}
      {pronto && <><p className="mt-5 text-sm">Confirmar <strong>{titulos[etapaSelecionada]}</strong> do pedido de <strong>{ficha.cliente}</strong>, por <strong>{nome}</strong>{etapaSelecionada === "prensa" ? `, separado para ${destino === "paulo" ? "Paulo" : "Celina"}` : etapaSelecionada === "entrega" ? ` (${modo})` : ""}?</p><button type="button" disabled={salvando} onClick={confirmar} className={`${botao} mt-4 w-full`}>{salvando ? "REGISTRANDO..." : "SIM, CONFIRMAR"}</button></>}
      {erro && <p role="alert" className="mt-3 text-sm text-red-300">{erro}</p>}
      <button type="button" disabled={salvando} onClick={voltar} className="mt-2 min-h-12 w-full text-sm text-zinc-300">Cancelar / voltar</button>
    </>}
  </>;
  return precisaAcesso && nome && !concluido && etapaSelecionada === atual ? <AcessoNome key={`${etapaSelecionada}-${nome}`} nome={nome} setor={etapaSelecionada === "costura" ? "costura" : "impressao"} voltar={() => setNome("")}>{moldura(conteudo)}</AcessoNome> : moldura(conteudo);
}

export default function RegistrarEtapaPage() { return <Suspense fallback={<p className="p-6 text-white">Carregando pedido...</p>}><RegistrarEtapa /></Suspense>; }
