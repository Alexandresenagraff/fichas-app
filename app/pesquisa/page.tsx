"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, getFirestore, onSnapshot } from "firebase/firestore";
import { Search, X } from "lucide-react";
import app from "../../firebase/config";
import AdminNavigation from "../components/AdminNavigation";
import CabecalhoSenagraff from "../components/CabecalhoSenagraff";
import { ETAPAS, etapaDaFicha, type Ficha } from "../lib/helpers";

function normalizar(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export default function Pesquisa() {
  const [busca, setBusca] = useState("");
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);

  useEffect(() => onSnapshot(collection(getFirestore(app), "fichas"), (snapshot) => {
    setFichas(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as Ficha));
    setCarregando(false);
    setErro(false);
  }, () => { setCarregando(false); setErro(true); }), []);

  const resultados = useMemo(() => {
    const termo = normalizar(busca.trim());
    if (!termo) return [];
    return fichas.filter((ficha) => {
      const campos = [ficha.cliente, ficha.email, ficha.id, ficha.numeroPedido, ficha.observacao, ...(ficha.detalhesComanda?.itens || []).map((item) => item.descricao)];
      return campos.some((campo) => typeof campo === "string" && normalizar(campo).includes(termo));
    }).sort((a, b) => (a.cliente || "").localeCompare(b.cliente || "", "pt-BR"));
  }, [busca, fichas]);

  return <main className="min-h-screen bg-slate-800 pb-28 text-white">
    <CabecalhoSenagraff />
    <div className="relative z-10 mx-auto mt-6 max-w-xl px-4 pb-6">
      <h1 className="mb-3 text-xl font-extrabold">PESQUISAR PEDIDOS</h1>
      <div className="mt-5 flex min-h-12 items-center gap-2 rounded-xl bg-zinc-900 px-3">
        <Search size={19} className="shrink-0 text-slate-400" aria-hidden="true" />
        <input type="search" value={busca} onChange={(event) => setBusca(event.target.value)} aria-label="Pesquisar cliente, código ou descrição do pedido" placeholder="Cliente, código ou descrição" className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none placeholder:text-zinc-500" />
        {busca && <button type="button" onClick={() => setBusca("")} aria-label="Limpar pesquisa" className="rounded-lg p-2 text-zinc-400 hover:text-white"><X size={17} /></button>}
      </div>
      {erro ? <p role="alert" className="mt-4 text-sm text-red-300">Não foi possível carregar os pedidos. Confira sua conexão e tente novamente.</p>
        : busca.trim() ? carregando ? <p className="mt-4 text-sm text-slate-300">Carregando pedidos...</p>
          : resultados.length ? <div className="mt-3 space-y-2"><p className="text-xs text-slate-400">{resultados.length} {resultados.length === 1 ? "pedido encontrado" : "pedidos encontrados"}</p>{resultados.map((ficha) => {
            const etapa = ETAPAS.find((item) => item.id === etapaDaFicha(ficha))?.label;
            return <Link key={ficha.id} href={`/fichas?fichaId=${encodeURIComponent(ficha.id || "")}`} className="block rounded-xl bg-zinc-900 p-3 transition hover:bg-zinc-800">
              <strong className="block break-words text-sm text-white">{ficha.cliente || "Cliente não informado"}</strong>
              <span className="mt-1 block text-xs text-slate-300">{ficha.entrega ? `Entrega: ${ficha.entrega.split("-").reverse().join("/")}` : "Entrega não informada"}{etapa ? ` · ${etapa}` : ""}</span>
              {ficha.observacao && <span className="mt-1 block break-words text-xs text-slate-400">{ficha.observacao}</span>}
            </Link>;
          })}</div> : <p className="mt-4 rounded-xl bg-zinc-900 p-4 text-center text-sm text-slate-400">Nenhum pedido encontrado.</p>
          : <p className="mt-3 text-xs text-slate-400">Pesquise pelo nome, contato, código ou descrição do pedido.</p>}
    </div>
    <AdminNavigation />
  </main>;
}
