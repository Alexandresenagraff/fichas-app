"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { collection, getFirestore, onSnapshot, query, where, type Timestamp } from "firebase/firestore";
import app from "../../firebase/config";
import type { Ficha } from "../lib/helpers";

type Recado = { id: string; mensagem?: string; setor?: string; visto?: boolean; resolvido?: boolean; criadoEm?: Timestamp | null; vistoEm?: Timestamp | null; resolvidoEm?: Timestamp | null };
type Evento = { chave: string; titulo: string; data?: string; detalhes?: string };

function dataLegivel(valor?: string): string {
  if (!valor) return "Data não registrada";
  if (/^\d{2}\/\d{2}\/\d{4}/.test(valor)) return valor;
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function dataOrdenacao(valor?: string): number {
  if (!valor) return 0;
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(valor);
  if (partes) return new Date(+partes[3], +partes[2] - 1, +partes[1], +(partes[4] || 0), +(partes[5] || 0)).getTime();
  return Date.parse(valor) || 0;
}

export default function HistoricoPedido({ ficha, iniciarAberto = false }: { ficha: Ficha; iniciarAberto?: boolean }) {
  const [aberto, setAberto] = useState(iniciarAberto);
  const [recados, setRecados] = useState<Recado[]>([]);
  const [erroRecados, setErroRecados] = useState(false);

  useEffect(() => {
    if (!aberto || !ficha.id) return;
    return onSnapshot(query(collection(getFirestore(app), "recados_producao"), where("fichaId", "==", ficha.id)), (snapshot) => {
      setRecados(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Recado));
      setErroRecados(false);
    }, () => setErroRecados(true));
  }, [aberto, ficha.id]);

  const eventos: Evento[] = [];
  const etapa = (chave: string, ativo: boolean | undefined, titulo: string, data?: string, detalhes?: string) => {
    if (ativo) eventos.push({ chave, titulo, data, detalhes });
  };
  etapa("venda", ficha.venda, "Venda registrada", ficha.vendaData, ficha.vendedor ? `Vendedor informado: ${ficha.vendedor}` : undefined);
  etapa("arte", ficha.arte, "Arte concluída", ficha.arteData);
  etapa("exportacao", ficha.exportacao, "Pedido exportado", ficha.exportacaoData);
  etapa("impressao", ficha.impressao, "Pedido impresso", ficha.impressaoData, ficha.impressoPor ? `Impresso por: ${ficha.impressoPor}` : undefined);
  etapa("prensa", ficha.prensa, "Prensagem concluída", ficha.prensaData, [ficha.prensaPor && `Registrado por: ${ficha.prensaPor}`, ficha.destinoCostura && `Separado para: ${ficha.destinoCostura === "paulo" ? "Paulo" : "Celina"}`].filter(Boolean).join(" · ") || undefined);
  etapa("corte", ficha.corte, "Corte concluído", ficha.corteData, ficha.cortePor ? `Registrado por: ${ficha.cortePor}` : undefined);
  etapa("costura", ficha.costura, "Enviado para costura", ficha.costuraData, ficha.costuraEnviadaPor ? `Levado por: ${ficha.costuraEnviadaPor}` : undefined);
  etapa("costura-concluida", ficha.costuraConcluida, "Costura concluída", ficha.costuraConcluidaData);
  etapa("retorno", ficha.retornoCosturaConfirmado, "Material recolhido", ficha.retornoCosturaData, ficha.retornoCosturaPor ? `Recolhido por: ${ficha.retornoCosturaPor}` : undefined);
  etapa("patch", ficha.patchAplicado, "Patch aplicado", ficha.patchData, ficha.patchPor ? `Registrado por: ${ficha.patchPor}` : undefined);
  etapa("conferencia", ficha.conferencia, "Conferência concluída", ficha.conferenciaData, ficha.conferenciaPor ? `Registrado por: ${ficha.conferenciaPor}` : undefined);
  etapa("entrega", ficha.entregaStatus, "Entrega concluída", ficha.entregaData, ficha.entregaPor ? `Registrado por: ${ficha.entregaPor}` : undefined);
  (ficha.historicoAprovacao || []).forEach((item, indice) => eventos.push({ chave: `aprovacao-${indice}`, titulo: item.tipo === "aprovacao" ? "Aprovação registrada" : item.tipo === "alteracao" ? "Alteração solicitada" : "Resposta registrada", data: item.dataHora, detalhes: [item.autor, item.mensagem].filter(Boolean).join(" · ") }));
  (ficha.historicoEdicoes || []).forEach((item, indice) => eventos.push({ chave: `edicao-${indice}`, titulo: "Dados do pedido alterados", data: item.dataHora, detalhes: item.alteracoes.map((alteracao) => `${alteracao.campo}: ${alteracao.anterior || "não informado"} → ${alteracao.novo || "não informado"}`).join("\n") }));
  recados.forEach((recado) => {
    eventos.push({ chave: `recado-${recado.id}`, titulo: `Recado${recado.setor ? ` · ${recado.setor}` : ""}`, data: recado.criadoEm?.toDate?.().toISOString(), detalhes: recado.mensagem });
    if (recado.visto && recado.vistoEm) eventos.push({ chave: `visto-${recado.id}`, titulo: "Recado marcado como visto", data: recado.vistoEm.toDate().toISOString(), detalhes: recado.mensagem });
    if (recado.resolvido) eventos.push({ chave: `resolvido-${recado.id}`, titulo: "Recado marcado como resolvido", data: recado.resolvidoEm?.toDate?.().toISOString(), detalhes: recado.mensagem });
  });
  eventos.sort((a, b) => dataOrdenacao(b.data) - dataOrdenacao(a.data));

  return <section className="rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-200">
    <button type="button" onClick={() => setAberto(!aberto)} aria-expanded={aberto} className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-xs font-bold"><span>HISTÓRICO DO PEDIDO</span>{aberto ? <EyeOff size={17} /> : <Eye size={17} />}</button>
    {aberto && <div className="space-y-2 border-t border-zinc-700 p-3">
      <p className="text-[11px] text-zinc-400">Mostra os registros disponíveis. Etapas desfeitas e alterações antigas podem não aparecer; nem todas as ações identificam quem as realizou.</p>
      {erroRecados && <p role="alert" className="text-xs text-red-300">Não foi possível carregar os recados.</p>}
      {!eventos.length ? <p className="text-xs text-zinc-400">Nenhum registro disponível.</p> : <ol className="max-h-80 space-y-2 overflow-y-auto">{eventos.map((evento) => <li key={evento.chave} className="rounded-lg bg-black/30 p-2 text-xs"><p className="font-bold text-zinc-100">{evento.titulo}</p><p className="mt-0.5 text-[10px] text-zinc-400">{dataLegivel(evento.data)}</p>{evento.detalhes && <p className="mt-1 whitespace-pre-wrap break-words text-zinc-300">{evento.detalhes}</p>}</li>)}</ol>}
    </div>}
  </section>;
}
