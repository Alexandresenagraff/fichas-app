"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import AdminNavigation from "../components/AdminNavigation";
import CabecalhoSenagraff from "../components/CabecalhoSenagraff";
import TestePadrao from "../components/TestePadrao";

export default function Usuarios() {
  const router = useRouter();
  return <main className="min-h-screen bg-slate-800 pb-28 text-white">
    <CabecalhoSenagraff subtitulo="ADMINISTRAÇÃO" compacto />
    <div className="relative mx-auto max-w-md px-3">
      <div className="mb-5 mt-2 flex items-center gap-3">
        <button type="button" onClick={() => router.push("/inicio")} aria-label="Voltar ao início" className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-300"><ArrowLeft size={18} /></button>
        <h1 className="text-xl font-bold">USUÁRIOS</h1>
      </div>
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="font-bold">ALEXANDRE</h2>
        <p className="mb-3 mt-1 text-xs text-slate-300">Designer · demonstração do padrão de acesso</p>
        <TestePadrao />
        <p className="text-xs leading-relaxed text-amber-200">Este é apenas um teste visual. O padrão não fica salvo e ainda não protege o acesso.</p>
      </section>
    </div>
    <AdminNavigation />
  </main>;
}
