"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { doc, getDoc, getFirestore } from "firebase/firestore";
import { QRCodeSVG } from "qrcode.react";
import app from "../../firebase/config";
import type { Ficha } from "../lib/helpers";
import { somaItensRegistrados } from "../lib/itensComanda";
import styles from "./print.module.css";

const moeda = (centavos: number) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const data = (valor?: string) => /^\d{4}-\d{2}-\d{2}$/.test(valor || "") ? valor!.split("-").reverse().join("/") : "—";
const coresDesigner: Record<string, string> = { alexandre: "#ead5dd", lazaro: "#d8e9df", edivan: "#d8e8f2", paulao: "#e1e4e8" };

function ComandaImpressao() {
  const id = useSearchParams().get("id") || "";
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro">("carregando");

  useEffect(() => {
    if (!id) return;
    let ativo = true;
    getDoc(doc(getFirestore(app), "fichas", id)).then((resultado) => {
      if (!ativo) return;
      if (!resultado.exists()) { setEstado("erro"); return; }
      setFicha({ ...resultado.data() as Ficha, id: resultado.id });
      setEstado("pronto");
    }).catch(() => { if (ativo) setEstado("erro"); });
    return () => { ativo = false; };
  }, [id]);

  if (!id) return <main className={styles.aviso}>Pedido não informado.</main>;
  if (estado !== "pronto" || !ficha) return <main className={styles.aviso}>{estado === "carregando" ? "Carregando comanda..." : "Não foi possível carregar esta comanda."}</main>;

  const detalhes = ficha.detalhesComanda;
  const itens = detalhes?.itens || [];
  const grupos = [
    { titulo: "Modelagem", valores: detalhes?.modelagens || [] },
    { titulo: "Tecido", valores: (detalhes?.tecidos || []).map((valor) => valor === "Outro" && detalhes?.outroTecido?.trim() ? `Outro: ${detalhes.outroTecido.trim()}` : valor) },
    { titulo: "Acabamento", valores: detalhes?.acabamentos || [] },
    { titulo: "Gola", valores: detalhes?.golas || [] },
  ];
  if (detalhes?.outroTecido?.trim() && !(detalhes.tecidos || []).includes("Outro")) grupos[1].valores.push(`Outro: ${detalhes.outroTecido.trim()}`);
  const pagamentos = ficha.pagamentos || [];
  const totalPago = pagamentos.reduce((total, pagamento) => total + pagamento.valorCentavos, 0);
  const somaItens = somaItensRegistrados(itens);
  const valoresDivergentes = somaItens !== null && ficha.valorTotalCentavos != null && somaItens !== ficha.valorTotalCentavos;
  const designerNormalizado = (ficha.designer || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const corDesigner = coresDesigner[designerNormalizado] || "#e5e7eb";

  return <main className={styles.tela}>
    <div className={styles.acoes}><button type="button" onClick={() => window.print()}>Imprimir / Salvar em PDF</button><p>Escolha papel A4 na horizontal para imprimir duas vias lado a lado. Para imprimir as cores, ative “gráficos de plano de fundo” nas opções de impressão. Confira a prévia: comandas longas podem ocupar mais de uma folha.</p>{valoresDivergentes && <p role="status" className={styles.alerta}>Confira os valores: a soma dos itens é {moeda(somaItens)} e o total do pedido é {moeda(ficha.valorTotalCentavos!)}. A diferença pode ser um desconto ou algum item não incluído.</p>}</div>
    <div className={styles.folha}>{[1, 2].map((via) => <article key={via} className={`${styles.comanda} ${via === 2 ? styles.segundaVia : ""}`}>
      <header className={styles.cabecalho} style={{ backgroundColor: corDesigner }}><div><h1>SENAGRAFF</h1><strong>COMANDA DE PEDIDO</strong>{ficha.numeroPedido && <p><b>Nº do pedido:</b> {ficha.numeroPedido}</p>}</div><div className={styles.datas}><p><b>Data do pedido:</b> {data(ficha.pedido)}</p><p className={styles.dataEntrega}><b>Entrega:</b> {data(ficha.entrega)}</p></div></header>
      <section className={styles.identificacao}>
        <div className={styles.dadosIdentificacao}>
          <p><b>Cliente:</b> {ficha.cliente || "—"}</p>
          <p><b>Contato / código:</b> {ficha.email || "—"}</p>
          <div className={styles.duasColunas}><p><b>Vendedor(a):</b> {ficha.vendedor || "—"}</p><p><b>Designer:</b> {ficha.designer || "—"}</p></div>
          <p><b>Observação:</b> {ficha.observacao || "—"}</p>
        </div>
        <div className={styles.qrConsulta}>
          <QRCodeSVG value={`https://senagraff-empresa.vercel.app/consulta-pedido?id=${encodeURIComponent(id)}`} size={100} level="M" marginSize={4} title="Consultar este pedido" />
        </div>
      </section>
      <h2 className={styles.titulo}>DESCRIÇÃO DOS ITENS</h2>
      <table className={styles.tabela}><thead style={{ backgroundColor: corDesigner }}><tr><th>QTD.</th><th>DESCRIÇÃO</th><th>V. UNIT.</th><th>TOTAL</th></tr></thead><tbody>
        {itens.map((item, indice) => <tr key={`item-${indice}`}><td>{String(item.quantidade).padStart(2, "0")}</td><td className={styles.descricao}>{item.descricao}</td><td>{item.valorUnitarioCentavos != null ? moeda(item.valorUnitarioCentavos) : "—"}</td><td>{item.valorUnitarioCentavos != null ? moeda(item.quantidade * item.valorUnitarioCentavos) : "—"}</td></tr>)}
        {Array.from({ length: Math.max(0, 14 - itens.length) }, (_, indice) => <tr key={`linha-vazia-${indice}`} aria-hidden="true"><td></td><td></td><td></td><td></td></tr>)}
      </tbody></table>
      <div className={styles.resumoComanda}>
        <section className={styles.grupos}>{grupos.map((grupo) => <div key={grupo.titulo}><h2>{grupo.titulo}</h2><p>{grupo.valores.length ? grupo.valores.join(", ") : "Não informado"}</p></div>)}</section>
        <section className={styles.financeiro} aria-label="Valores do pedido" style={{ backgroundColor: corDesigner }}>
          <div className={styles.valorDestaque}><h2>TOTAL GERAL R$</h2><p>{ficha.valorTotalCentavos != null ? moeda(ficha.valorTotalCentavos) : "Não informado"}</p></div>
          <div className={styles.entradas}><h2>ENTRADAS R$</h2><p>{pagamentos.length ? moeda(totalPago) : "Não informado"}</p>{pagamentos.length > 0 && <div className={styles.recebimentos}>{pagamentos.map((pagamento, indice) => <p key={indice}>{data(pagamento.data)} — {moeda(pagamento.valorCentavos)}</p>)}</div>}</div>
          {ficha.valorTotalCentavos != null && <p className={styles.restante}><b>Restante:</b> {moeda(ficha.valorTotalCentavos - totalPago)}{!pagamentos.length && " (sem recebimentos registrados)"}</p>}
        </section>
      </div>
      <div className={styles.qrImpressao}><QRCodeSVG value={`https://senagraff-empresa.vercel.app/registrar-impressao?id=${encodeURIComponent(id)}`} size={100} level="M" marginSize={4} title="Registrar etapa do pedido" /><span>REGISTRAR ETAPA</span></div>
    </article>)}</div>
  </main>;
}

export default function ComandaPage() {
  return <Suspense fallback={<main className={styles.aviso}>Carregando comanda...</main>}><ComandaImpressao /></Suspense>;
}
