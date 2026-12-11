"use client";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { onSnapshot } from "firebase/firestore";
import AdminNavigation from "../components/AdminNavigation";
import CabecalhoSenagraff from "../components/CabecalhoSenagraff";
import TestePadrao from "../components/TestePadrao";
import AcessoPin from "../components/AcessoPin";
import { DESIGNERS, VENDEDORES } from "../lib/helpers";
import { referenciaPadrao, type SetorAcesso } from "../lib/padraoAcesso";

function Pessoa({ nome, setor }: { nome: string; setor: SetorAcesso }) {
  const [cadastrado, setCadastrado] = useState<boolean | null>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => onSnapshot(referenciaPadrao(setor, nome), (snapshot) => { setCadastrado(snapshot.exists()); setErro(false); }, () => setErro(true)), [nome, setor]);
  const permitePin = setor === "designer" && nome === "PAULÃO";
  return <div className="rounded-xl bg-slate-800 p-3"><h3 className="text-sm font-bold">{nome}</h3><div className="mt-2">{erro ? <p role="alert" className="text-xs text-red-300">Não foi possível verificar o cadastro.</p> : cadastrado === null ? <p className="text-xs text-slate-300">Verificando cadastro...</p> : <><p className="mb-2 text-xs text-slate-300">{cadastrado ? "Acesso cadastrado" : "Acesso ainda não cadastrado"}{permitePin ? " · Escolha desenho ou PIN" : ""}</p><TestePadrao nome={nome} setor={setor} redefinir={cadastrado} />{permitePin && <AcessoPin redefinir={cadastrado} />}</>}</div></div>;
}

export default function Usuarios() {
  const router = useRouter();
  const grupos: { titulo: string; setor: SetorAcesso; nomes: readonly string[] }[] = [
    { titulo: "VENDEDORES", setor: "vendedor", nomes: VENDEDORES }, { titulo: "DESIGNERS", setor: "designer", nomes: DESIGNERS },
    { titulo: "COSTURA", setor: "costura", nomes: ["CELINA", "PAULO"] }, { titulo: "IMPRESSÃO", setor: "impressao", nomes: ["ÍCARO", "CÉSAR"] },
  ];
  return <main className="min-h-screen bg-slate-800 pb-28 text-white"><CabecalhoSenagraff subtitulo="ADMINISTRAÇÃO" compacto /><div className="relative mx-auto max-w-md px-3"><div className="mb-5 mt-2 flex items-center gap-3"><button type="button" onClick={() => router.push("/inicio")} aria-label="Voltar ao início" className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-300"><ArrowLeft size={18} /></button><h1 className="text-xl font-bold">USUÁRIOS</h1></div>
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4"><h2 className="mb-3 text-sm font-bold">SENHAS DE ACESSO</h2><p className="mb-3 text-xs leading-relaxed text-amber-200">Trava simples para organizar o acesso. A Administração ainda não está protegida e qualquer pessoa com acesso a ela pode redefinir os padrões.</p><div className="space-y-2">{grupos.map((grupo) => <details key={grupo.setor} className="rounded-xl border border-zinc-700 bg-zinc-950 p-3"><summary className="cursor-pointer text-xs font-bold">{grupo.titulo}</summary><div className="mt-3 space-y-2">{grupo.nomes.map((nome) => <Pessoa key={nome} nome={nome} setor={grupo.setor} />)}</div></details>)}</div></section>
  </div><AdminNavigation /></main>;
}
