"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { collection, getDocs, getFirestore } from "firebase/firestore";
import app from "../../firebase/config";
import { type Ficha, VENDEDORES } from "../lib/helpers";
import styles from "./relatorio.module.css";

const moeda = (valor: number) => (valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataFormatada = (data: string) => data.split("-").reverse().join("/");

function dataDaVenda(ficha: Ficha): string {
  if (ficha.pedido) return ficha.pedido;
  const partes = ficha.vendaData?.split(" ")[0].split("/");
  return partes?.length === 3 ? `${partes[2]}-${partes[1]}-${partes[0]}` : "";
}

function Relatorio() {
  const parametros = useSearchParams();
  const mes = parametros.get("mes") || "";
  const vendedor = parametros.get("vendedor") || "";
  const valido = /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) && (!vendedor || VENDEDORES.includes(vendedor));
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro">("carregando");

  useEffect(() => {
    let ativo = true;
    getDocs(collection(getFirestore(app), "fichas"))
      .then((snapshot) => {
        if (!ativo) return;
        setFichas(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Ficha));
        setEstado("pronto");
      })
      .catch(() => { if (ativo) setEstado("erro"); });
    return () => { ativo = false; };
  }, []);

  const dados = useMemo(() => {
    const selecionadas = fichas.filter((ficha) => ficha.venda && (!vendedor || ficha.vendedor === vendedor));
    const vendas = selecionadas.filter((ficha) => dataDaVenda(ficha).startsWith(`${mes}-`)).sort((a, b) => dataDaVenda(a).localeCompare(dataDaVenda(b)) || (a.cliente || "").localeCompare(b.cliente || ""));
    const recebimentos = selecionadas.flatMap((ficha) => (Array.isArray(ficha.pagamentos) ? ficha.pagamentos : [])
      .filter((pagamento) => typeof pagamento.data === "string" && pagamento.data.startsWith(`${mes}-`) && Number.isFinite(pagamento.valorCentavos))
      .map((pagamento, indice) => ({ ...pagamento, cliente: ficha.cliente, vendedor: ficha.vendedor, chave: `${ficha.id}-${indice}` })))
      .sort((a, b) => a.data.localeCompare(b.data) || (a.cliente || "").localeCompare(b.cliente || ""));
    return {
      vendas, recebimentos,
      totalVendas: vendas.reduce((soma, ficha) => soma + (typeof ficha.valorTotalCentavos === "number" && Number.isFinite(ficha.valorTotalCentavos) ? ficha.valorTotalCentavos : 0), 0),
      semValor: vendas.filter((ficha) => typeof ficha.valorTotalCentavos !== "number" || !Number.isFinite(ficha.valorTotalCentavos)).length,
      semData: selecionadas.filter((ficha) => !dataDaVenda(ficha)).length,
      totalRecebido: recebimentos.reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0),
    };
  }, [fichas, mes, vendedor]);

  if (!valido) return <main className={styles.mensagem}>Escolha um mês e um vendedor válidos na tela de relatórios.</main>;
  if (estado === "carregando") return <main className={styles.mensagem}>Carregando relatório...</main>;
  if (estado === "erro") return <main className={styles.mensagem}>Não foi possível carregar os pedidos. Confira sua conexão e tente novamente.</main>;

  const [ano, numeroMes] = mes.split("-");
  const periodo = new Date(Number(ano), Number(numeroMes) - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return <main className={styles.fundo}>
    <div className={styles.acoes}><button type="button" onClick={() => window.print()}>Imprimir / Salvar em PDF</button><p>Confira os dados antes de imprimir. Para salvar, escolha PDF na impressão.</p></div>
    <article className={styles.pagina}>
      <header className={styles.cabecalho}><div><strong>SENAGRAFF</strong><h1>RELATÓRIO COMERCIAL MENSAL</h1></div><div><p><b>Período:</b> {periodo}</p><p><b>Vendedor:</b> {vendedor || "Todos os vendedores"}</p></div></header>
      <section className={styles.resumo}><div><span>Pedidos no mês</span><strong>{dados.vendas.length}</strong></div><div><span>Total vendido</span><strong>{moeda(dados.totalVendas)}</strong></div><div><span>Recebido no mês</span><strong>{moeda(dados.totalRecebido)}</strong></div></section>
      <section><h2>VENDAS DO MÊS</h2><p className={styles.nota}>Pela data do pedido; quando não informada, pela data de lançamento.</p>
        <table><thead><tr><th>Data</th><th>Cliente</th><th>Vendedor</th><th>Valor do pedido</th></tr></thead><tbody>
          {dados.vendas.map((ficha) => <tr key={ficha.id}><td>{dataFormatada(dataDaVenda(ficha))}</td><td>{ficha.cliente || "Não informado"}</td><td>{ficha.vendedor || "Não informado"}</td><td>{typeof ficha.valorTotalCentavos === "number" && Number.isFinite(ficha.valorTotalCentavos) ? moeda(ficha.valorTotalCentavos) : "Não informado"}</td></tr>)}
          {dados.vendas.length === 0 && <tr><td colSpan={4}>Nenhuma venda encontrada neste mês.</td></tr>}
        </tbody></table>
        {dados.semValor > 0 && <p className={styles.nota}>{dados.semValor} pedido(s) sem valor informado não entram na soma das vendas.</p>}
        {dados.semData > 0 && <p className={styles.nota}>{dados.semData} pedido(s) sem data de pedido ou lançamento não puderam ser incluídos por mês.</p>}
      </section>
      <section><h2>RECEBIMENTOS DO MÊS</h2><p className={styles.nota}>Pela data do pagamento, inclusive pagamentos de pedidos feitos em outros meses.</p>
        <table><thead><tr><th>Data</th><th>Cliente</th><th>Vendedor</th><th>Valor recebido</th></tr></thead><tbody>
          {dados.recebimentos.map((pagamento) => <tr key={pagamento.chave}><td>{dataFormatada(pagamento.data)}</td><td>{pagamento.cliente || "Não informado"}</td><td>{pagamento.vendedor || "Não informado"}</td><td>{moeda(pagamento.valorCentavos)}</td></tr>)}
          {dados.recebimentos.length === 0 && <tr><td colSpan={4}>Nenhum recebimento registrado neste mês.</td></tr>}
        </tbody></table>
      </section>
      <footer>Relatório baseado nos dados registrados no aplicativo.</footer>
    </article>
  </main>;
}

export default function RelatorioComercial() {
  return <Suspense fallback={<main className={styles.mensagem}>Carregando relatório...</main>}><Relatorio /></Suspense>;
}
