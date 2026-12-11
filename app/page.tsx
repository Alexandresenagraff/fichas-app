"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, ArrowRight, Lock, X } from "lucide-react";
import styles from "./abertura.module.css";

export default function Home() {
  const router = useRouter();
  const [menuAberto, setMenuAberto] = useState(false);
  const [aberturaVisivel, setAberturaVisivel] = useState(true);
  const [entrada, setEntrada] = useState<"empresa" | "cliente" | "antiga" | null>(null);

  useEffect(() => {
    const dominio = window.location.hostname.toLowerCase();
    const destino = dominio === "senagraff-empresa.vercel.app" ? "empresa" : dominio === "senagraff-cliente-vip.vercel.app" ? "cliente" : "antiga";
    // A escolha depende do endereço aberto no navegador, indisponível na renderização inicial.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEntrada(destino);
    if (destino === "empresa") router.replace("/inicio");
  }, [router]);

  useEffect(() => {
    let jaMostrada = false;
    try { jaMostrada = sessionStorage.getItem("senagraffAbertura") === "1"; } catch { /* A animação continua funcionando sem armazenamento. */ }
    const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!jaMostrada) {
      try { sessionStorage.setItem("senagraffAbertura", "1"); } catch { /* A abertura ainda poderá ser pulada. */ }
    }
    const tempo = window.setTimeout(() => setAberturaVisivel(false), jaMostrada || movimentoReduzido ? 0 : 2000);
    return () => window.clearTimeout(tempo);
  }, []);

  if (!entrada || entrada === "empresa") return <main className="min-h-screen bg-slate-800" aria-label="Abrindo a área da empresa" />;

  return (
    <main
      className="min-h-[100svh] flex items-center justify-center px-6 pt-6 pb-40 bg-cover bg-center relative"
      style={{
        backgroundImage:
          "linear-gradient(rgba(0,0,0,0.65), rgba(0,0,0,0.65)), url('/fundo.png')",
      }}
    >
      {aberturaVisivel && <div className={styles.abertura} aria-label="Abertura Senagraff">
        <div className={styles.marca} aria-hidden="true">
          <svg className={styles.simbolo} viewBox="130 78 250 230"><image href="/icon-512.png" width="512" height="512" /></svg>
          <svg className={styles.nome} viewBox="15 315 485 115"><image href="/icon-512.png" width="512" height="512" /></svg>
        </div>
      </div>}
      {entrada === "antiga" && <button
        onClick={() => setMenuAberto(!menuAberto)}
        className="absolute top-4 right-4 text-white p-2.5 bg-zinc-900/60 border border-zinc-800 backdrop-blur-md rounded-xl hover:bg-zinc-800 active:scale-95 transition-all duration-200 cursor-pointer shadow-lg"
        title="Menu"
      >
        {menuAberto ? <X size={20} /> : <Menu size={20} />}
      </button>}

      {menuAberto && (
        <div className="absolute top-16 right-4 bg-zinc-900/90 border border-zinc-800 backdrop-blur-md rounded-2xl shadow-2xl overflow-hidden min-w-44 animate-[slideDown_0.2s_ease-out]">
          <button
            onClick={() => {
              setMenuAberto(false);
              router.push("/adm");
            }}
            className="w-full text-left px-4 py-3 hover:bg-zinc-800 text-xs font-bold text-zinc-300 hover:text-white transition flex items-center gap-2 cursor-pointer"
          >
            <Lock size={13} /> Acesso Interno
          </button>
        </div>
      )}

      <div className="w-full max-w-sm translate-y-6">
      <div className="w-full p-8 text-center">
        <h1 className="text-2xl font-extrabold mb-2 tracking-tight text-white">
          Olá, você é VIP!
        </h1>

        <p className="text-zinc-400 text-xs mb-6">
          Acompanhe seu pedido aqui!
        </p>

        <div className="flex flex-col gap-4">
          <button
            onClick={() => router.push("/cliente")}
            className="relative overflow-hidden bg-blue-600 hover:bg-blue-755 hover:scale-105 active:scale-95 text-white font-bold py-3.5 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg cursor-pointer text-xs uppercase tracking-wider"
          >
            <span className="relative z-10">Quero acompanhar!</span>
            <ArrowRight size={14} className="relative z-10" />
            <span className="shine"></span>
          </button>
        </div>
      </div>
      </div>
      <div className="absolute bottom-[calc(4rem+env(safe-area-inset-bottom))] left-6 right-6 flex flex-col items-center text-center text-white">
        <a
          href="https://www.instagram.com/reel/DTuX08Fjt_4/?avpt=MmJ3YjNtbHA1cGg0"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Comece por aqui: veja o vídeo sobre o processo do pedido no Instagram (abre em outra aba)"
          className="relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-full bg-slate-950/70 px-5 py-2.5 text-xs font-extrabold tracking-wide text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg> COMECE POR AQUI!
          <span className="shine motion-reduce:hidden" aria-hidden="true" />
        </a>
        <p className="mt-2 text-xs text-white">Entenda cada etapa do seu pedido.</p>
      </div>
    </main>
  );
}
