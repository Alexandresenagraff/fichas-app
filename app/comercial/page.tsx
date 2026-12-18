"use client";

import { useEffect, useState, Suspense, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Search, X, Calendar, User, Eye, EyeOff, Siren, CheckCircle2 } from "lucide-react";
import NotificationBell from "../components/NotificationBell";
import AvatarPessoa from "../components/AvatarPessoa";
import ClientPdfLink from "../components/ClientPdfLink";
import AdminNavigation from "../components/AdminNavigation";
import TituloSetor from "../components/TituloSetor";
import DetalhesComanda, { novaComanda } from "../components/DetalhesComanda";
import AcoesPedido from "../components/AcoesPedido";
import { cartaoPedido, contadorSetor, numeroContador, rotuloContador } from "../lib/estilosSetor";
import OlhoPedido from "../components/OlhoPedido";
import ListaVisual from "../components/ListaVisual";
import ResumoFinanceiro from "../components/ResumoFinanceiro";
import AcessoIndividual from "../components/AcessoIndividual";
import { processarItensComanda, valorEmCentavos, type ItemComandaRascunho } from "../lib/itensComanda";
import { linkPastaDrive } from "../lib/pastaDrive";
import formulario from "./novo-pedido.module.css";

import app from "../../firebase/config";
import { collection, doc, getFirestore, onSnapshot, updateDoc, runTransaction, setDoc } from "firebase/firestore";
import { correspondePesquisa } from "../lib/pesquisaPedidos";
import NumeroPedido from "../components/NumeroPedido";
import { formatarNumeroPedido, periodoDoPedido } from "../lib/numeroPedido";

import {
  formatarDataHora,
  etapaDaFicha,
  ETAPAS,
  VENDEDORES,
  DESIGNERS,
  type Ficha,
  type Etapa,
  type HistoricoAprovacao,
} from "../lib/helpers";
import { DashboardSkeleton } from "../components/Skeleton";

const db = getFirestore(app);
const RASCUNHO_INICIO = "senagraff-rascunho-novo-pedido-inicio";

const centavos = valorEmCentavos;
const moeda = (valor: number) => (valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const coresContador: Record<Etapa, string> = {
  arteParaCriar: "text-amber-400", aguardandoAprovacao: "text-yellow-400", alteracaoSolicitada: "text-red-400",
  exportacao: "text-yellow-400", impressao: "text-sky-400", prensa: "text-orange-400", corte: "text-blue-400",
  costura: "text-pink-400", patch: "text-purple-400", conferencia: "text-teal-400", entrega: "text-emerald-400",
};

function ComercialContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const vendedorParam = searchParams.get("vendedor") || "";
  const veioDoInicio = searchParams.get("origem") === "inicio" && !vendedorParam;

  const [modalAberto, setModalAberto] = useState(() => searchParams.get("novo") === "1");
  const [mensagemSalva, setMensagemSalva] = useState("");
  const [modalAlteracao, setModalAlteracao] = useState(false);
  const [fichaAlteracao, setFichaAlteracao] = useState<Ficha | null>(null);
  const [mensagemAlteracao, setMensagemAlteracao] = useState("");
  const [pedidos, setPedidos] = useState<Ficha[]>([]);
  const [pedidosAbertos, setPedidosAbertos] = useState<Record<string, boolean>>({});
  const [carregando, setCarregando] = useState(true);
  const [abaAtiva, setAbaAtiva] = useState<Etapa>("arteParaCriar");
  const [contadorAberto, setContadorAberto] = useState(false);
  const [financeiroAberto, setFinanceiroAberto] = useState(false);
  const [vendedorFinanceiro, setVendedorFinanceiro] = useState(vendedorParam);
  const [mesFinanceiro, setMesFinanceiro] = useState(() => { const hoje = new Date(); return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`; });
  const [meta, setMeta] = useState("");
  const [metaSalva, setMetaSalva] = useState<number | null>(null);
  const [erroMeta, setErroMeta] = useState("");
  const [salvandoMeta, setSalvandoMeta] = useState(false);
  const vendedorDaMeta = vendedorParam || vendedorFinanceiro;

  useEffect(() => {
    if (!mensagemSalva) return;
    const timer = window.setTimeout(() => setMensagemSalva(""), 4000);
    return () => window.clearTimeout(timer);
  }, [mensagemSalva]);

  useEffect(() => {
    if (!vendedorDaMeta || !/^\d{4}-\d{2}$/.test(mesFinanceiro)) return;
    return onSnapshot(doc(db, "metas_comerciais", `${encodeURIComponent(vendedorDaMeta)}_${mesFinanceiro}`), (snapshot) => {
      const valor = snapshot.exists() ? snapshot.data().valorCentavos : null;
      setMetaSalva(typeof valor === "number" ? valor : null);
      setMeta(typeof valor === "number" ? (valor / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
      setErroMeta("");
    }, () => { setMetaSalva(null); setMeta(""); setErroMeta("Não foi possível carregar a meta."); });
  }, [vendedorDaMeta, mesFinanceiro]);

  async function salvarMeta() {
    const valor = centavos(meta);
    if (!vendedorDaMeta || !/^\d{4}-\d{2}$/.test(mesFinanceiro) || !Number.isSafeInteger(valor) || valor <= 0) {
      setErroMeta("Selecione vendedor e mês e informe uma meta maior que zero."); return;
    }
    setSalvandoMeta(true);
    try {
      await setDoc(doc(db, "metas_comerciais", `${encodeURIComponent(vendedorDaMeta)}_${mesFinanceiro}`), { vendedor: vendedorDaMeta, mes: mesFinanceiro, valorCentavos: valor });
      setErroMeta("");
    } catch { setErroMeta("Não foi possível salvar a meta. Tente novamente."); }
    finally { setSalvandoMeta(false); }
  }
  const [busca, setBusca] = useState("");

  const [cliente, setCliente] = useState("");
  const [email, setEmail] = useState("");
  const [vendedor, setVendedor] = useState(vendedorParam);
  const [observacao, setObservacao] = useState("");
  const [pastaDrive, setPastaDrive] = useState("");
  const [designer, setDesigner] = useState("");
  const [pedido, setPedido] = useState("");
  const [entrega, setEntrega] = useState("");
  const [urgenciaExtrema, setUrgenciaExtrema] = useState(false);
  const [detalhesComanda, setDetalhesComanda] = useState(novaComanda);
  const [linhasComanda, setLinhasComanda] = useState<ItemComandaRascunho[]>([]);
  const [totalManual, setTotalManual] = useState(false);
  const [valorTotal, setValorTotal] = useState("");
  const [entrada, setEntrada] = useState("");
  const [dataEntrada, setDataEntrada] = useState("");

  useEffect(() => {
    if (!veioDoInicio) return;
    try {
      const salvo = sessionStorage.getItem(RASCUNHO_INICIO);
      if (!salvo) return;
      const rascunho = JSON.parse(salvo) as {
        cliente: string; email: string; vendedor: string; observacao: string; designer: string; pastaDrive?: string;
        pedido: string; entrega: string; urgenciaExtrema: boolean; detalhesComanda: ReturnType<typeof novaComanda>;
        linhasComanda: ItemComandaRascunho[]; totalManual: boolean; valorTotal: string; entrada: string; dataEntrada: string;
      };
      // Restaura somente o rascunho desta aba, ao voltar a abrir pelo Início.
      /* eslint-disable react-hooks/set-state-in-effect */
      setCliente(rascunho.cliente || ""); setEmail(rascunho.email || ""); setVendedor(rascunho.vendedor || "");
      setObservacao(rascunho.observacao || ""); setDesigner(rascunho.designer || ""); setPedido(rascunho.pedido || "");
      setPastaDrive(rascunho.pastaDrive || "");
      setEntrega(rascunho.entrega || ""); setUrgenciaExtrema(Boolean(rascunho.urgenciaExtrema));
      setDetalhesComanda(rascunho.detalhesComanda || novaComanda()); setLinhasComanda(rascunho.linhasComanda || []);
      setTotalManual(Boolean(rascunho.totalManual)); setValorTotal(rascunho.valorTotal || "");
      setEntrada(rascunho.entrada || ""); setDataEntrada(rascunho.dataEntrada || "");
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // Se não houver rascunho disponível, o formulário permanece vazio.
    }
  }, [veioDoInicio]);

  function fecharNovoPedido() {
    if (!veioDoInicio) { setModalAberto(false); return; }
    try {
      sessionStorage.setItem(RASCUNHO_INICIO, JSON.stringify({ cliente, email, vendedor, observacao, pastaDrive, designer, pedido, entrega, urgenciaExtrema, detalhesComanda, linhasComanda, totalManual, valorTotal, entrada, dataEntrada }));
    } catch {
      alert("Não foi possível guardar o rascunho neste aparelho. Mantenha o formulário aberto para não perder os dados.");
      return;
    }
    router.replace("/inicio");
  }
  const [salvandoFicha, setSalvandoFicha] = useState(false);
  const [pagamentoFicha, setPagamentoFicha] = useState<Ficha | null>(null);
  const [valorPagamento, setValorPagamento] = useState("");
  const [dataPagamento, setDataPagamento] = useState("");
  const [salvandoPagamento, setSalvandoPagamento] = useState(false);
  const [pagamentoEditado, setPagamentoEditado] = useState<{ indice: number; valorCentavos: number; data: string } | null>(null);
  const somaItensAtual = processarItensComanda(linhasComanda).soma;
  const totalInformadoAtual = valorTotal.trim() ? centavos(valorTotal) : NaN;
  const valoresDivergentes = somaItensAtual !== null && Number.isSafeInteger(totalInformadoAtual) && somaItensAtual !== totalInformadoAtual;

  function atualizarLinhasComanda(linhas: ItemComandaRascunho[]) {
    setLinhasComanda(linhas);
    if (!totalManual) {
      const { soma } = processarItensComanda(linhas);
      setValorTotal(soma === null ? "" : (soma / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }
  }

  function usarSomaDosItens() {
    const { soma } = processarItensComanda(linhasComanda);
    if (soma === null) return;
    if (totalManual && valorTotal && centavos(valorTotal) !== soma && !window.confirm("Substituir o valor final informado pela soma dos itens?")) return;
    setValorTotal((soma / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    setTotalManual(false);
  }

  function limparFormulario() {
    if (veioDoInicio) {
      try { sessionStorage.removeItem(RASCUNHO_INICIO); } catch { /* O pedido já salvo não depende do rascunho. */ }
    }
    setCliente(""); setEmail(""); setVendedor(vendedorParam); setObservacao(""); setPastaDrive("");
    setDesigner(""); setPedido(""); setEntrega(""); setUrgenciaExtrema(false);
    setDetalhesComanda(novaComanda()); setLinhasComanda([]); setTotalManual(false);
    setValorTotal(""); setEntrada(""); setDataEntrada("");
  }

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "fichas"),
      (snapshot) => {
        const lista: Ficha[] = [];
        snapshot.forEach((item) => {
          const dados = item.data() as Ficha;
          if (dados.venda) {
            lista.push({ ...dados, id: item.id });
          }
        });
        setPedidos(lista);
        setCarregando(false);
      },
      (error) => {
        console.error("Erro onSnapshot comercial:", error);
        setCarregando(false);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (modalAlteracao) setModalAlteracao(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalAlteracao]);

  const fichaIdParam = searchParams.get("fichaId");

  useEffect(() => {
    if (fichaIdParam && pedidos.length > 0) {
      const fichaAlvo = pedidos.find((p) => p.id === fichaIdParam);
      if (fichaAlvo) {
        const etapa = etapaDaFicha(fichaAlvo);
        if (etapa) {
          // Mantém a aba alinhada à ficha aberta pelo link de notificação.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setAbaAtiva(etapa);
        }
      }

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
  }, [fichaIdParam, pedidos]);

  async function salvarFicha() {
    if (salvandoFicha) return;
    if (!cliente.trim()) {
      alert("Digite o nome do cliente");
      return;
    }

    if (!vendedor) {
      alert("Selecione o vendedor.");
      return;
    }

    if (!designer) {
      alert("Selecione o designer.");
      return;
    }

    if (!pedido) {
      alert("Selecione a data do pedido.");
      return;
    }

    if (!entrega) {
      alert("Selecione a data de entrega");
      return;
    }

    if (pastaDrive.trim() && !linkPastaDrive(pastaDrive)) { alert("Cole um link válido do Google Drive, começando com https://drive.google.com/."); return; }
    const resultadoItens = processarItensComanda(linhasComanda);
    if (resultadoItens.erro) { alert(resultadoItens.erro); return; }
    const total = valorTotal ? centavos(valorTotal) : 0;
    const recebido = entrada ? centavos(entrada) : 0;
    if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(recebido) || recebido < 0 || recebido > total || (recebido > 0 && !dataEntrada)) {
      alert("Confira os valores e a data da entrada. A entrada não pode superar o valor total.");
      return;
    }

    setSalvandoFicha(true);
    try {
      const dadosPedido = {
        cliente,
        email,
        vendedor,
        observacao,
        pastaDrive: pastaDrive.trim(),
        designer,
        pedido,
        entrega,
        urgenciaExtrema,
        detalhesComanda: { ...detalhesComanda, itens: resultadoItens.itens },
        ...(valorTotal ? { valorTotalCentavos: total } : {}),
        pagamentos: recebido > 0 ? [{ valorCentavos: recebido, data: dataEntrada }] : [],
        pdfLink: "",
        venda: true,
        vendaData: formatarDataHora(),
        arte: false,
        arteData: "",
        arteAprovada: false,
        alteracaoSolicitada: false,
        historicoAprovacao: [],
        exportacao: false,
        impressao: false,
        prensa: false,
        corte: false,
        costura: false,
        controleTransporteCostura: true,
        costureiroPaulo: false,
        costureiroCelina: false,
        costuraConcluida: false,
        conferencia: false,
        entregaStatus: false,
        envio: false,
        retirada: false,
        criadoEm: new Date(),
      };
      // A sequência é compartilhada por mês e salva junto ao pedido, na mesma
      // transação, para não repetir números em cadastros simultâneos.
      const periodo = periodoDoPedido(pedido);
      const contadorRef = doc(db, "contadores_pedidos", periodo.contador);
      const numeroSalvo = await runTransaction(db, async (transacao) => {
        const contador = await transacao.get(contadorRef);
        const ultimo = contador.exists() ? contador.data().ultimo : 0;
        if (!Number.isSafeInteger(ultimo) || ultimo < 0) {
          throw new Error("Não foi possível gerar o número: contador inválido.");
        }
        let sequencia = ultimo + 1;
        let numero = formatarNumeroPedido(sequencia, periodo.sufixo);
        let referencia = doc(db, "fichas", numero);
        while ((await transacao.get(referencia)).exists()) {
          sequencia += 1;
          numero = formatarNumeroPedido(sequencia, periodo.sufixo);
          referencia = doc(db, "fichas", numero);
        }
        transacao.set(contadorRef, { ultimo: sequencia });
        transacao.set(referencia, { ...dadosPedido, numeroPedido: numero });
        return numero;
      });

      if (urgenciaExtrema) {
        setMensagemSalva(`Pedido nº ${numeroSalvo} salvo com urgência extrema!`);
      } else {
        setMensagemSalva(`Pedido nº ${numeroSalvo} salvo!`);
      }
      limparFormulario();
      setModalAberto(false);
    } catch (error) {
      console.error(error);
      alert(error instanceof Error && error.message.startsWith("Não foi possível gerar") ? error.message : "Não foi possível salvar o pedido. Confira a conexão e as permissões do aplicativo e tente novamente.");
    } finally {
      setSalvandoFicha(false);
    }
  }

  async function registrarPagamento() {
    const valor = centavos(valorPagamento);
    if (!pagamentoFicha?.id || !Number.isSafeInteger(valor) || valor <= 0 || !dataPagamento || salvandoPagamento) {
      alert("Informe um valor positivo e a data do recebimento."); return;
    }
    if (pagamentoEditado && !window.confirm(`Confirmar alteração do pagamento para ${moeda(valor)} em ${dataPagamento.split("-").reverse().join("/")}?`)) return;
    setSalvandoPagamento(true);
    try {
      await runTransaction(db, async (transaction) => {
        const ref = doc(db, "fichas", pagamentoFicha.id!);
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) throw new Error("Pedido não encontrado");
        const ficha = snapshot.data() as Ficha;
        const pagamentos = ficha.pagamentos || [];
        if (pagamentoEditado) {
          const original = pagamentos[pagamentoEditado.indice];
          if (!original || original.valorCentavos !== pagamentoEditado.valorCentavos || original.data !== pagamentoEditado.data) throw new Error("Este pagamento foi alterado. Feche a janela e tente novamente.");
        }
        const recebido = pagamentos.reduce((soma, pagamento, indice) => soma + (indice === pagamentoEditado?.indice ? 0 : pagamento.valorCentavos), 0);
        if (ficha.valorTotalCentavos == null || recebido + valor > ficha.valorTotalCentavos) throw new Error("O pagamento supera o saldo restante.");
        const atualizado = { valorCentavos: valor, data: dataPagamento };
        const novosPagamentos = pagamentoEditado ? pagamentos.map((pagamento, indice) => indice === pagamentoEditado.indice ? atualizado : pagamento) : [...pagamentos, atualizado];
        transaction.update(ref, { pagamentos: novosPagamentos });
      });
      setPagamentoFicha(null); setPagamentoEditado(null); setValorPagamento(""); setDataPagamento("");
    } catch (error) { alert(error instanceof Error ? error.message : "Erro ao registrar pagamento"); }
    finally { setSalvandoPagamento(false); }
  }

  async function solicitarAlteracao(ficha: Ficha) {
    if (!mensagemAlteracao.trim()) {
      alert("Descreva a alteração solicitada");
      return;
    }

    if (!ficha.id) return;

    try {
      const dataHoraFormatada = formatarDataHora();
      const solicitanteNome = vendedorParam || ficha.vendedor || "Vendedor";

      const novaMensagem: HistoricoAprovacao = {
        dataHora: dataHoraFormatada,
        autor: solicitanteNome,
        mensagem: mensagemAlteracao.trim(),
        tipo: "alteracao",
      };

      const novaAlteracao = {
        id: Math.random().toString(36).substring(2, 11) + "_" + Date.now(),
        descricao: mensagemAlteracao.trim(),
        dataHora: dataHoraFormatada,
        solicitante: solicitanteNome,
        status: "pendente" as const,
      };

      const historico = ficha.historicoAprovacao || [];
      const alteracoes = ficha.alteracoes || [];

      await updateDoc(doc(db, "fichas", ficha.id), {
        arte: false,
        alteracaoSolicitada: true,
        historicoAprovacao: [...historico, novaMensagem],
        alteracoes: [...alteracoes, novaAlteracao],
      });

      setMensagemAlteracao("");
      setFichaAlteracao(null);
      setModalAlteracao(false);
    } catch (error) {
      console.error(error);
      alert("Erro ao solicitar alteração");
    }
  }

  async function aprovarArte(ficha: Ficha) {
    if (!ficha.id) return;

    try {
      const novaMensagem: HistoricoAprovacao = {
        dataHora: formatarDataHora(),
        autor: vendedorParam || ficha.vendedor || "Vendedor",
        mensagem: "Arte aprovada comercialmente.",
        tipo: "aprovacao",
      };

      const historico = ficha.historicoAprovacao || [];

      await updateDoc(doc(db, "fichas", ficha.id), {
        arteAprovada: true,
        alteracaoSolicitada: false,
        historicoAprovacao: [...historico, novaMensagem],
      });
    } catch (error) {
      console.error(error);
      alert("Erro ao aprovar arte");
    }
  }

  function abrirModalAlteracao(ficha: Ficha) {
    setFichaAlteracao(ficha);
    setMensagemAlteracao("");
    setModalAlteracao(true);
  }

  const pedidosDoVendedor = useMemo(() => {
    return vendedorParam
      ? pedidos.filter((ficha) => ficha.vendedor === vendedorParam)
      : pedidos;
  }, [pedidos, vendedorParam]);

  const pedidosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return pedidosDoVendedor.filter((ficha) => {
      const matchBusca =
        correspondePesquisa(termo, ficha.cliente, ficha.numeroPedido);
      const matchEtapa = Boolean(termo) || etapaDaFicha(ficha) === abaAtiva;
      return matchBusca && matchEtapa;
    });
  }, [pedidosDoVendedor, busca, abaAtiva]);

  const contagens = useMemo(() => {
    return ETAPAS.reduce(
      (total, etapa) => ({
        ...total,
        [etapa.id]: pedidosDoVendedor.filter(
          (ficha) => etapaDaFicha(ficha) === etapa.id
        ).length,
      }),
      {} as Record<Etapa, number>
    );
  }, [pedidosDoVendedor]);

  const vendasDoMes = pedidos.filter((ficha) => {
    if (!vendedorDaMeta || ficha.vendedor !== vendedorDaMeta || ficha.valorTotalCentavos == null) return false;
    const partes = ficha.vendaData?.split(" ")[0]?.split("/");
    const dataLancamento = partes?.length === 3 ? `${partes[2]}-${partes[1]}-${partes[0]}` : "";
    return (ficha.pedido || dataLancamento).startsWith(`${mesFinanceiro}-`);
  });
  const totalVendido = vendasDoMes.reduce((soma, ficha) => soma + (ficha.valorTotalCentavos || 0), 0);
  const recebidoNoMes = pedidos.filter((ficha) => vendedorDaMeta && ficha.vendedor === vendedorDaMeta).flatMap((ficha) => ficha.pagamentos || []).filter((pagamento) => pagamento.data.startsWith(`${mesFinanceiro}-`)).reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0);

  const renderizarLista = () => (
        <div className="space-y-3">
          {carregando ? (
            <DashboardSkeleton />
          ) : pedidosFiltrados.length > 0 ? (
            pedidosFiltrados.map((ficha) => {
              const aberto = pedidosAbertos[ficha.id || ""] ?? (ficha.id === fichaIdParam);
              return (
              <div
                key={ficha.id}
                id={`ficha-${ficha.id}`}
                className={`${cartaoPedido} !border-0`}
              >
                <div className="flex flex-wrap items-start justify-between mb-3 gap-x-3 gap-y-1">
                  <div className="order-3 w-full min-w-0">
                    <ClientPdfLink
                      pdfLink={ficha.pdfLink}
                      className="text-lg font-normal uppercase break-words leading-tight text-white"
                    >
                      {ficha.cliente}
                    </ClientPdfLink>
                    <NumeroPedido ficha={ficha} />
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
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
                  <div className="order-1"><OlhoPedido aberto={aberto} controles={`conteudo-comercial-${ficha.id}`} onClick={() => setPedidosAbertos((atual) => ({ ...atual, [ficha.id || ""]: !aberto }))} /></div>
                  <div className="order-2 ml-auto flex shrink-0 flex-col items-end"><AcoesPedido ficha={ficha} mostrarValores /><span className="text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400">{ficha.designer || "—"}</span></div>
                </div>

                {ficha.pedido && (
                  <p className="text-xs text-zinc-400 mb-1 flex items-center gap-1.5">
                    <Calendar size={13} className="text-zinc-500" />
                    Pedido:{" "}
                    <span className="text-zinc-300 font-normal">
                      {ficha.pedido.split("-").reverse().join("/")}
                    </span>
                  </p>
                )}

                {ficha.entrega && (
                  <p className="text-xs text-zinc-400 mb-1 flex items-center gap-1.5">
                    <Calendar size={13} className="text-zinc-500" />
                    Entrega:{" "}
                    <span className="text-zinc-300 font-normal">
                      {ficha.entrega.split("-").reverse().join("/")}
                    </span>
                  </p>
                )}

                {ficha.vendedor && (
                  <p className="text-xs text-zinc-400 mb-2 flex items-center gap-1.5">
                    <User size={13} className="text-zinc-500" />
                    Vendedor:{" "}
                    <span className="text-zinc-300 font-normal">
                      {ficha.vendedor}
                    </span>
                  </p>
                )}

                <div id={`conteudo-comercial-${ficha.id}`} hidden={!aberto}>
                {ficha.valorTotalCentavos != null && (() => {
                  const recebido = (ficha.pagamentos || []).reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0);
                  return <div className="mt-3 rounded-xl bg-zinc-900 p-3 text-xs text-zinc-300 space-y-1">
                    <p>Total: {moeda(ficha.valorTotalCentavos!)}</p><p>Recebido: {moeda(recebido)}</p><p>Restante: {moeda(ficha.valorTotalCentavos! - recebido)}</p>
                    {(ficha.pagamentos || []).map((pagamento, index) => <div key={index} className="flex flex-wrap items-center justify-between gap-2"><span>{pagamento.data.split("-").reverse().join("/")} — {moeda(pagamento.valorCentavos)}</span><button type="button" className="rounded-lg px-2 py-1 font-semibold text-blue-300 hover:bg-zinc-800" onClick={() => { setPagamentoFicha(ficha); setPagamentoEditado({ indice: index, ...pagamento }); setValorPagamento((pagamento.valorCentavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })); setDataPagamento(pagamento.data); }}>Corrigir</button></div>)}
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      {recebido < ficha.valorTotalCentavos! && <button className="min-h-10 rounded-lg bg-blue-600 px-3 py-2 font-bold text-white" onClick={() => { setPagamentoFicha(ficha); setPagamentoEditado(null); setValorPagamento(""); setDataPagamento(""); }}>Registrar pagamento</button>}
                    </div>
                  </div>;
                })()}

                {ficha.historicoAprovacao && ficha.historicoAprovacao.length > 0 && (
                  <div className="bg-black/50 border border-zinc-900 rounded-xl p-3.5 mt-3 mb-3 space-y-2 max-h-40 overflow-y-auto scrollbar-thin">
                    {ficha.historicoAprovacao.map((item, index) => (
                      <div key={index} className="text-xs border-l-2 border-zinc-700 pl-2.5">
                        <p className="text-[10px] text-zinc-500 mb-0.5">
                          {item.dataHora} — {item.autor}
                        </p>
                        <p className="text-zinc-300">{item.mensagem}</p>
                      </div>
                    ))}
                  </div>
                )}

                {etapaDaFicha(ficha) === "aguardandoAprovacao" && (
                  <div className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-zinc-900/60">
                    <button
                      onClick={() => abrirModalAlteracao(ficha)}
                      className="bg-red-650/15 border border-red-900/50 hover:bg-red-650/25 active:scale-95 transition-all duration-200 text-red-400 rounded-xl p-2.5 text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      ✏️ SOLICITAR ALTERAÇÃO
                    </button>
                    <button
                      onClick={() => aprovarArte(ficha)}
                      className="bg-green-650/15 border border-green-900/50 hover:bg-green-650/25 active:scale-95 transition-all duration-200 text-green-400 rounded-xl p-2.5 text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      ✅ APROVAR ARTE
                    </button>
                  </div>
                )}

                {ficha.pdfLink && (
                  <a
                    href={ficha.pdfLink}
                    target="_blank"
                    rel="noreferrer"
                    className="block bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 text-center rounded-xl p-2.5 text-xs font-bold mt-3 text-blue-400 hover:text-blue-300"
                  >
                    📄 VISUALIZAR FICHA
                  </a>
                )}
                </div>
              </div>
            ); })
          ) : (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-zinc-400 text-xs">
              {busca
                ? "Nenhum cliente encontrado"
                : `Nenhum pedido em ${ETAPAS.find((e) => e.id === abaAtiva)?.label}`}
            </div>
          )}
        </div>
  );

  return (
    <main className="min-h-screen bg-slate-800 pb-28 text-white">
      <TituloSetor nome="COMERCIAL" />
      <div className="relative max-w-md mx-auto px-3 pt-7">
        {mensagemSalva && <div role="status" className="fixed left-1/2 top-4 z-50 flex w-[min(90vw,24rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950 px-4 py-3 text-sm font-semibold text-emerald-100 shadow-lg motion-safe:animate-[pedidoSalvo_0.25s_ease-out]"><CheckCircle2 size={20} className="shrink-0 text-emerald-400" aria-hidden="true" /><span className="flex-1">{mensagemSalva}</span><button type="button" onClick={() => setMensagemSalva("")} aria-label="Fechar aviso" className="p-1"><X size={16} /></button></div>}
        {/* HEADER */}
        <div className={`flex items-center justify-between mb-3 ${vendedorParam ? "mt-2" : "mt-5"}`}>
          <div className="flex min-w-0 items-center gap-3">
            {vendedorParam && <AvatarPessoa nome={vendedorParam} setor="comercial" />}
            <h1 className="text-xl font-bold tracking-tight">{vendedorParam || "Acompanhamento de pedidos"}</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="order-2 sm:order-none">
              <NotificationBell />
            </div>
          </div>
        </div>

        {vendedorParam && <div aria-hidden="true" className="barra-navegacao-brilho relative mt-5 mb-5 h-px" />}
        {/* BUSCA */}
        <div className="bg-zinc-900 rounded-2xl p-3 mb-2 relative flex items-center gap-2">
          <Search size={16} className="text-zinc-500 ml-1" />
          <input
            type="text"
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

        {/* ABAS */}
        <section className="mb-5">
        <button type="button" onClick={() => setContadorAberto((aberto) => !aberto)} aria-expanded={contadorAberto} aria-controls="contador-geral-comercial" className="flex min-h-11 w-full items-center justify-between rounded-xl bg-zinc-900 px-3 text-left text-xs font-bold text-zinc-200">
          <span>CONTADOR GERAL</span>
          {contadorAberto ? <EyeOff size={17} aria-label="Recolher contador" /> : <Eye size={17} aria-label="Visualizar contador" />}
        </button>
        <div id="contador-geral-comercial" hidden={!contadorAberto} className={contadorAberto ? "mt-2 grid grid-cols-2 gap-1 rounded-xl bg-zinc-950 p-2" : "hidden"}>
          {ETAPAS.map((etapa, indice) => {
            const ativo = abaAtiva === etapa.id;
            return (
              <button
                key={etapa.id}
                onClick={() => setAbaAtiva(etapa.id)}
                aria-pressed={ativo}
                className={`${contadorSetor} !border-0 active:scale-[0.98] ${indice === ETAPAS.length - 1 && ETAPAS.length % 2 !== 0 ? "col-span-2" : ""} ${
                  ativo
                    ? "bg-zinc-800 border-zinc-700 text-white"
                    : "bg-zinc-900 border-zinc-800/85 text-zinc-400 hover:bg-zinc-850 hover:text-zinc-300"
                }`}
              >
                <span className={rotuloContador}>{etapa.label}</span>
                <strong className={`${numeroContador} ${ativo ? "text-white" : coresContador[etapa.id]}`}>{contagens[etapa.id]}</strong>
              </button>
            );
          })}
        </div>
        {!contadorAberto && <p className="mt-1 px-1 text-[10px] text-slate-300">Etapa selecionada: {ETAPAS.find((etapa) => etapa.id === abaAtiva)?.label}</p>}
        </section>

        {vendedorParam && <ListaVisual fichas={pedidosDoVendedor} className="mb-1.5 [&>button]:border-0" />}

        <section className="mb-1.5">
          <button type="button" onClick={() => setFinanceiroAberto((aberto) => !aberto)} aria-expanded={financeiroAberto} aria-controls="contador-financeiro" className="flex min-h-11 w-full items-center justify-between rounded-xl bg-zinc-900 px-3 text-left text-xs font-bold text-zinc-200">
            <span>CONTADOR FINANCEIRO</span>{financeiroAberto ? <EyeOff size={17} aria-label="Recolher contador financeiro" /> : <Eye size={17} aria-label="Visualizar contador financeiro" />}
          </button>
          <div id="contador-financeiro" hidden={!financeiroAberto} className="mt-2 space-y-3 rounded-xl bg-zinc-900 p-3 text-xs text-zinc-200">
            {!vendedorParam && <label className="block font-semibold text-zinc-300">Vendedor<select value={vendedorFinanceiro} onChange={(e) => setVendedorFinanceiro(e.target.value)} className="mt-1 block min-h-10 w-full rounded-lg bg-black px-3 text-white"><option value="">Selecione o vendedor</option>{VENDEDORES.map((nome) => <option key={nome} value={nome}>{nome}</option>)}</select></label>}
            <label className="block font-semibold text-zinc-300">Mês das vendas<input type="month" value={mesFinanceiro} onChange={(e) => setMesFinanceiro(e.target.value)} className="mt-1 block min-h-10 w-full max-w-60 rounded-lg bg-black px-3 text-white [color-scheme:dark]" /></label>
            {vendedorDaMeta && <>
              <ResumoFinanceiro indicadores={[{ titulo: "Total vendido", valor: moeda(totalVendido), destaque: true }, { titulo: "Pedidos com valor", valor: vendasDoMes.length }, { titulo: "Recebido no mês", valor: moeda(recebidoNoMes) }]} />
              <div className="space-y-2 rounded-xl bg-zinc-950/70 p-3">
              <div><label htmlFor="meta-mensal" className="block font-semibold text-zinc-300">Meta do mês (R$)</label><div className="mt-1 flex gap-2"><input id="meta-mensal" type="text" inputMode="decimal" value={meta} onChange={(e) => setMeta(e.target.value)} placeholder="Ex.: 10000,00" className="min-h-10 min-w-0 flex-1 rounded-lg bg-black px-3 font-normal text-white" /><button type="button" disabled={salvandoMeta} onClick={salvarMeta} className="min-h-10 shrink-0 rounded-lg bg-blue-700 px-3 font-bold text-white disabled:opacity-50">{salvandoMeta ? "Salvando..." : "Salvar"}</button></div></div>
              {erroMeta && <p role="alert" className="text-red-400">{erroMeta}</p>}
              {metaSalva != null && metaSalva > 0 && !erroMeta && <>
                <p className="leading-relaxed text-zinc-300">Meta: <strong className="text-white">{moeda(metaSalva)}</strong> · Atingido: <strong className="text-white">{Math.round(totalVendido / metaSalva * 100)}%</strong> · Falta: <strong className="text-white">{moeda(Math.max(metaSalva - totalVendido, 0))}</strong></p>
                <div role="progressbar" aria-label="Progresso da meta de vendas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(totalVendido / metaSalva * 100))} className="h-2.5 overflow-hidden rounded-full bg-zinc-700">
                  <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${Math.min(100, Math.max(0, totalVendido / metaSalva * 100))}%` }} />
                </div>
              </>}
              </div>
              {mesFinanceiro && <a href={`/relatorio-comercial?mes=${encodeURIComponent(mesFinanceiro)}&vendedor=${encodeURIComponent(vendedorDaMeta)}`} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center justify-center rounded-lg bg-blue-600 px-4 text-center font-bold text-white hover:bg-blue-700">IMPRIMIR RELATÓRIO MENSAL</a>}
            </>}
          </div>
        </section>

        {!busca.trim() && renderizarLista()}

      </div>

      {/* MODAL NOVO PEDIDO */}
      {modalAberto && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-start justify-center p-3 overflow-y-auto"
        >
          <div
            className={`${formulario.janela} bg-zinc-900 rounded-3xl shadow-2xl w-full max-w-md animate-[slideDown_0.2s_ease-out]`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`${formulario.cabecalho} flex items-center justify-between gap-2`}>
              <h2 className="text-xl font-extrabold tracking-tight text-white">NOVO PEDIDO</h2>
              <div className="flex items-center gap-3">
              <button type="button" disabled={salvandoFicha} onClick={() => { if (window.confirm("Limpar todos os dados deste pedido e começar novamente?")) limparFormulario(); }} className="min-h-10 px-2 text-xs font-bold text-sky-300 hover:text-sky-100 disabled:opacity-50">LIMPAR</button>
              <button
                type="button"
                aria-label="Fechar novo pedido"
                disabled={salvandoFicha}
                onClick={fecharNovoPedido}
                className="p-2 text-zinc-500 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <X size={20} />
              </button>
              </div>
            </div>

            <div className={formulario.campos}>
              <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Nome do cliente *</span><input type="text" value={cliente} onChange={(e) => setCliente(e.target.value)} required className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none focus:border-blue-400" /></label>
              <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">E-mail, telefone ou código do cliente</span><input type="text" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none focus:border-blue-400" /></label>
              <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Vendedor *</span><select required value={vendedor} onChange={(e) => setVendedor(e.target.value)} className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none focus:border-blue-400"><option value="">Selecione o vendedor</option>{VENDEDORES.map((nome) => <option key={nome} value={nome}>{nome}</option>)}</select></label>
              <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Observação</span><input type="text" value={observacao} onChange={(e) => setObservacao(e.target.value)} className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none focus:border-blue-400" /></label>
              <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Link da pasta do cliente no Drive (opcional)</span><input type="url" value={pastaDrive} onChange={(e) => setPastaDrive(e.target.value)} placeholder="Cole aqui o link da pasta" className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-blue-400" /></label>
              <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Designer *</span><select required value={designer} onChange={(e) => setDesigner(e.target.value)} className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none focus:border-blue-400"><option value="">Selecione o designer</option>{DESIGNERS.map((nome) => <option key={nome} value={nome}>{nome}</option>)}</select></label>
              <div className={`${formulario.datas} grid grid-cols-2 gap-2`}>
                <label className="relative block min-w-0"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Data do pedido *</span><input required type="date" value={pedido} onChange={(e) => setPedido(e.target.value)} className="h-12 min-w-0 w-full rounded-xl border border-zinc-700 bg-black px-2 pb-1 pt-5 text-xs text-white outline-none focus:border-blue-400" /></label>
                <label className="relative block min-w-0"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Data da entrega *</span><input type="date" value={entrega} onChange={(e) => { const valor = e.target.value.replace(/-(\d{2})-/, (match, mes) => mes === "00" ? "-01-" : match); setEntrega(valor); }} required className="h-12 min-w-0 w-full rounded-xl border border-zinc-700 bg-black px-2 pb-1 pt-5 text-xs text-white outline-none focus:border-blue-400" /></label>
              </div>
              <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Valor total do pedido (R$)</span><input type="text" inputMode="decimal" value={valorTotal} onChange={(e) => { setValorTotal(e.target.value); setTotalManual(true); }} placeholder="Ex.: 1.000,00" className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-blue-400" /></label>
              {linhasComanda.length > 0 && totalManual && <div className="text-xs text-zinc-400">Valor final mantido como informado. {processarItensComanda(linhasComanda).soma !== null && <button type="button" onClick={usarSomaDosItens} className="min-h-9 font-semibold text-blue-300 underline">Usar soma dos itens</button>}</div>}
              <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Entrada recebida (R$), opcional</span><input type="text" inputMode="decimal" value={entrada} onChange={(e) => setEntrada(e.target.value)} placeholder="Ex.: 500,00" className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-blue-400" /></label>
              {entrada && <label className="relative block"><span className="absolute left-3 top-1.5 text-[10px] font-semibold text-zinc-400">Data do recebimento{centavos(entrada) > 0 ? " *" : ""}</span><input type="date" value={dataEntrada} onChange={(e) => setDataEntrada(e.target.value)} className="h-12 w-full rounded-xl border border-zinc-700 bg-black px-3 pb-1 pt-5 text-xs text-white outline-none focus:border-blue-400" /></label>}
              <div className={formulario.detalhes}><DetalhesComanda valor={detalhesComanda} onChange={setDetalhesComanda} linhas={linhasComanda} onLinhasChange={atualizarLinhasComanda} /></div>
              {valoresDivergentes && <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">Confira os valores: a soma dos itens é {moeda(somaItensAtual)} e o total informado é {moeda(totalInformadoAtual)}. A diferença pode ser um desconto ou algum item não incluído.</p>}
              <div className="flex gap-2">
                <button type="button" onClick={() => setUrgenciaExtrema((ativa) => !ativa)} aria-pressed={urgenciaExtrema} aria-label={urgenciaExtrema ? "Urgência extrema ativada; toque para desativar" : "Ativar urgência extrema"} title={urgenciaExtrema ? "Urgência extrema ativada" : "Ativar urgência extrema"} className={`flex min-h-12 min-w-14 items-center justify-center gap-1 rounded-xl border px-3 text-white transition ${urgenciaExtrema ? "border-white bg-red-600 ring-2 ring-red-300" : "border-red-800 bg-red-900 hover:bg-red-800"}`}>
                  <Siren size={21} aria-hidden="true" />{urgenciaExtrema && <span className="text-[10px] font-bold">ATIVA</span>}
                </button>
                <button type="button" disabled={salvandoFicha} onClick={salvarFicha} className="min-h-12 flex-1 rounded-xl bg-blue-600 p-3 text-xs font-bold text-white shadow-lg transition hover:bg-blue-700 active:scale-95 disabled:opacity-50">{salvandoFicha ? "SALVANDO..." : "SALVAR"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {pagamentoFicha && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setPagamentoFicha(null)}><div className="w-full max-w-sm space-y-3 rounded-2xl bg-zinc-900 p-5 text-white" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold">{pagamentoEditado ? "Corrigir pagamento" : "Registrar pagamento"} — {pagamentoFicha.cliente}</h2>
        <label className="block text-xs">Valor recebido (R$)<input type="text" inputMode="decimal" value={valorPagamento} onChange={(e) => setValorPagamento(e.target.value)} placeholder="Ex.: 500,00" className="mt-1 w-full rounded-xl bg-black p-3" /></label>
        <label className="block text-xs">Data do recebimento<input type="date" value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)} className="mt-1 w-full rounded-xl bg-black p-3" /></label>
        <div className="flex gap-2"><button disabled={salvandoPagamento} onClick={registrarPagamento} className="rounded-xl bg-blue-600 px-4 py-3 text-sm">Salvar pagamento</button><button onClick={() => setPagamentoFicha(null)} className="px-3 text-sm">Cancelar</button></div>
      </div></div>}

      {/* MODAL SOLICITAR ALTERAÇÃO */}
      {modalAlteracao && fichaAlteracao && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-start justify-center p-3 overflow-y-auto"
          onClick={() => setModalAlteracao(false)}
        >
          <div
            className="bg-zinc-900 rounded-3xl shadow-2xl p-6 mt-10 border border-zinc-800 w-full max-w-md animate-[slideDown_0.2s_ease-out]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold tracking-tight">SOLICITAR ALTERAÇÃO</h2>
              <button
                onClick={() => setModalAlteracao(false)}
                className="text-zinc-500 hover:text-white transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-xs text-zinc-400 mb-3 bg-black/35 p-2.5 rounded-xl border border-zinc-800">
              Cliente: <span className="text-white font-extrabold">{fichaAlteracao.cliente}</span>
            </p>

            <textarea
              placeholder="Descreva a alteração solicitada pelo cliente..."
              value={mensagemAlteracao}
              onChange={(e) => setMensagemAlteracao(e.target.value)}
              rows={5}
              className="w-full bg-black border border-zinc-750 rounded-xl p-3 outline-none text-xs text-white resize-none focus:border-zinc-500"
            />

            <button
              onClick={() => solicitarAlteracao(fichaAlteracao)}
              className="w-full bg-red-655 hover:bg-red-700 hover:scale-105 active:scale-95 transition-all duration-200 rounded-xl p-3 text-xs font-bold text-white shadow-lg cursor-pointer mt-4"
            >
              ENVIAR SOLICITAÇÃO
            </button>
          </div>
        </div>
      )}
      <button type="button" onClick={() => setModalAberto(true)} aria-label="Criar novo pedido" title="Novo pedido" className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(145deg,#303238,#17181c)] text-white shadow-[0_6px_20px_#0009,inset_0_1px_4px_#ffffff20] transition hover:scale-105 active:scale-95">
        <Plus size={28} aria-hidden="true" />
      </button>
      <AdminNavigation />
    </main>
  );
}

export default function Comercial() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-black p-3 text-white">
          <DashboardSkeleton />
        </main>
      }
    >
      <AcessoIndividual setor="vendedor" parametro="vendedor" nomes={VENDEDORES}><ComercialContent /></AcessoIndividual>
    </Suspense>
  );
}
