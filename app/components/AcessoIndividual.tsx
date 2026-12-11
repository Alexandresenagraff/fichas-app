"use client";
import { useEffect, useState, type ReactNode } from "react";
import { onSnapshot } from "firebase/firestore";
import { useSearchParams } from "next/navigation";
import { normalizarAcesso, referenciaPadrao, type SetorAcesso } from "../lib/padraoAcesso";
import TestePadrao from "./TestePadrao";
import AcessoPin from "./AcessoPin";

function AcessoNome({ nome, setor, children }: { nome: string; setor: SetorAcesso; children: ReactNode }) {
  const [acesso, setAcesso] = useState<{ hash: string; salt: string; tipo?: string } | null | undefined>();
  const [liberado, setLiberado] = useState(false);
  const [erro, setErro] = useState(false);
  useEffect(() => onSnapshot(referenciaPadrao(setor, nome), (snapshot) => {
    if (!snapshot.exists()) { setAcesso(null); setErro(false); return; }
    const dados = snapshot.data();
    if (typeof dados.hash !== "string" || typeof dados.salt !== "string") { setErro(true); return; }
    if (dados.tipo === "pin" && (setor !== "designer" || normalizarAcesso(nome) !== "paulao")) { setErro(true); return; }
    if (dados.tipo && dados.tipo !== "pin") { setErro(true); return; }
    setAcesso({ hash: dados.hash, salt: dados.salt, tipo: dados.tipo }); setErro(false);
  }, () => setErro(true)), [nome, setor]);
  if (erro) return <main className="flex min-h-screen items-center justify-center bg-slate-900 p-6 text-center text-white"><div><p>Não foi possível verificar o acesso. Confira a conexão e tente novamente.</p><a className="mt-4 inline-block text-sky-300" href="/inicio">Voltar ao início</a></div></main>;
  if (acesso === undefined) return <main className="min-h-screen bg-slate-900 p-6 text-white">Verificando acesso...</main>;
  if (acesso && !liberado) return <main className="min-h-screen bg-slate-900">{acesso.tipo === "pin" ? <AcessoPin hash={acesso.hash} salt={acesso.salt} desbloquear={() => setLiberado(true)} /> : <TestePadrao nome={nome} setor={setor} hash={acesso.hash} salt={acesso.salt} desbloquear={() => setLiberado(true)} />}</main>;
  return children;
}

export default function AcessoIndividual({ setor, parametro, nomes, children }: { setor: SetorAcesso; parametro: string; nomes: readonly string[]; children: ReactNode }) {
  const valor = useSearchParams().get(parametro) || "";
  const nome = nomes.find((item) => normalizarAcesso(item) === normalizarAcesso(valor));
  if (!nome) return children;
  return <AcessoNome key={`${setor}-${nome}`} setor={setor} nome={nome}>{children}</AcessoNome>;
}
