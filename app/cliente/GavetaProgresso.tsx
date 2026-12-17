"use client";

import { useEffect, useRef } from "react";
import { Check, FileText, Info, X } from "lucide-react";
import type { Ficha } from "../lib/helpers";
import estilos from "./gaveta.module.css";

type Props = { pedido: Ficha; situacao: { texto: string; indice: number | null }; onClose: () => void };

export default function GavetaProgresso({ pedido, situacao, onClose }: Props) {
  const fecharRef = useRef<HTMLButtonElement>(null);
  const dialogoRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    fecharRef.current?.focus();
    function teclado(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab") return;
      const elementos = dialogoRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]');
      if (!elementos?.length) return;
      const primeiro = elementos[0];
      const ultimo = elementos[elementos.length - 1];
      if (event.shiftKey && document.activeElement === primeiro) { event.preventDefault(); ultimo.focus(); }
      else if (!event.shiftKey && document.activeElement === ultimo) { event.preventDefault(); primeiro.focus(); }
    }
    document.addEventListener("keydown", teclado);
    return () => { document.removeEventListener("keydown", teclado); document.body.style.overflow = overflowAnterior; focoAnterior?.focus(); };
  }, [onClose]);

  const etapas = [
    { concluida: pedido.venda, nome: "Compra realizada", data: pedido.vendaData },
    { concluida: pedido.arte, nome: "Arte / layout", data: pedido.arteData },
    { concluida: pedido.exportacao, nome: "Aplicação no molde", data: pedido.exportacaoData },
    { concluida: pedido.impressao, nome: "Impressão", data: pedido.impressaoData },
    { concluida: pedido.prensa, nome: "Prensagem", data: pedido.prensaData },
    ...(pedido.destinoCostura === "paulo" ? [] : [{ concluida: pedido.corte, nome: "Corte", data: pedido.corteData }]),
    { concluida: pedido.costuraConcluida, nome: "Costura", data: pedido.costuraConcluidaData },
    { concluida: pedido.conferencia, nome: "Conferência", data: pedido.conferenciaData },
    { concluida: pedido.entregaStatus, nome: "Envio / retirada", data: pedido.entregaData },
  ];

  return <div className={estilos.camada}>
    <button type="button" className={estilos.fundo} onClick={onClose} aria-label="Fechar detalhes do pedido" tabIndex={-1} />
    <section ref={dialogoRef} role="dialog" aria-modal="true" aria-labelledby="titulo-progresso-cliente" className={estilos.gaveta}>
      <div className={estilos.alca} aria-hidden="true" />
      <header className={estilos.cabecalho}>
        <div><h2 id="titulo-progresso-cliente">Etapas do pedido</h2><p className={estilos.cliente}>{pedido.cliente}</p></div>
        <button ref={fecharRef} type="button" onClick={onClose} aria-label="Fechar detalhes do pedido" className={estilos.fechar}><X size={21} /></button>
      </header>
      <div className={estilos.conteudo}>
        <div className={estilos.situacao}><Info size={19} aria-hidden="true" /><p>Situação atual<br /><strong>{situacao.texto}</strong></p></div>
        <ol className={estilos.lista}>
          {etapas.map((etapa, indice) => {
            const atual = situacao.indice === indice;
            const proxima = etapas[indice + 1];
            const linhaConcluida = Boolean(proxima && etapa.concluida && (proxima.concluida || situacao.indice === indice + 1));
            return <li key={etapa.nome} className={estilos.etapa}>
              {linhaConcluida && <span className={estilos.linhaConcluida} aria-hidden="true" style={{ animationDelay: `${indice * 0.12}s` }} />}
              <span className={`${estilos.marcador} ${atual ? estilos.atual : etapa.concluida ? estilos.concluida : estilos.pendente}`} aria-hidden="true">{etapa.concluida && !atual && <Check size={12} strokeWidth={3} />}</span>
              <div><p className={`${etapa.concluida || atual ? estilos.nome : estilos.nomePendente} ${atual ? estilos.nomeAtual : ""}`}>{etapa.nome}{atual && <span className={estilos.etapaAtual}> · etapa atual</span>}</p>
                {etapa.concluida && <p className={estilos.descricao}>Concluída{etapa.data ? ` · ${etapa.data}` : ""}</p>}
              </div>
            </li>;
          })}
        </ol>
        {pedido.pdfLink && <a href={pedido.pdfLink} target="_blank" rel="noreferrer" className={estilos.ficha}><FileText size={16} aria-hidden="true" /> Visualizar molde (PDF)</a>}
      </div>
    </section>
  </div>;
}
