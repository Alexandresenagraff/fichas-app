"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole, X } from "lucide-react";
import { getFirestore, runTransaction } from "firebase/firestore";
import app from "../../firebase/config";
import { calcularPadrao, referenciaPadrao, type SetorAcesso } from "../lib/padraoAcesso";

export default function AcessoPin({ nome, setor, redefinir = false, hash, salt, desbloquear, voltar }: { nome: string; setor: SetorAcesso; redefinir?: boolean; hash?: string; salt?: string; desbloquear?: () => void; voltar?: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [primeiro, setPrimeiro] = useState("");
  const [pin, setPin] = useState("");
  const [etapa, setEtapa] = useState<"criar" | "confirmar" | "sucesso">("criar");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  function fechar() {
    if (salvando) return;
    setAberto(false); setPrimeiro(""); setPin(""); setErro(""); setEtapa("criar");
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!/^\d{4}$/.test(pin) || salvando) { setErro("Digite exatamente 4 números."); return; }
    if (desbloquear) {
      if (!hash || !salt) return;
      setSalvando(true); setErro("");
      try {
        if (await calcularPadrao(Array.from(pin, Number), salt) === hash) desbloquear();
        else { setErro("PIN incorreto. Tente novamente."); setPin(""); }
      } catch { setErro("Não foi possível verificar o PIN neste aparelho."); }
      finally { setSalvando(false); }
      return;
    }
    if (etapa === "criar") { setPrimeiro(pin); setPin(""); setErro(""); setEtapa("confirmar"); return; }
    if (pin !== primeiro) { setPin(""); setErro("Os PINs não são iguais. Digite novamente."); return; }
    setSalvando(true); setErro("");
    try {
      const saltNovo = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
      const hashNovo = await calcularPadrao(Array.from(primeiro, Number), saltNovo);
      await runTransaction(getFirestore(app), async (transacao) => {
        const ref = referenciaPadrao(setor, nome);
        const existente = await transacao.get(ref);
        if (!redefinir && existente.exists()) throw new Error(`Já existe um acesso cadastrado para ${nome}. Atualize a tela.`);
        if (redefinir && !existente.exists()) throw new Error("O acesso anterior não existe mais. Atualize a tela.");
        transacao.set(ref, { hash: hashNovo, salt: saltNovo, tipo: "pin" });
      });
      setPrimeiro(""); setPin(""); setEtapa("sucesso");
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível salvar o PIN."); }
    finally { setSalvando(false); }
  }

  return <>
    {!desbloquear && <button type="button" onClick={() => { if (!redefinir || window.confirm(`Deseja redefinir o acesso de ${nome}? O acesso atual só será substituído após confirmar o novo PIN.`)) setAberto(true); }} className="mb-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-sky-700/50 bg-sky-950/40 px-3 text-xs font-semibold text-sky-100"><LockKeyhole size={15} /> {redefinir ? "REDEFINIR COM PIN" : "CADASTRAR PIN DE 4 DÍGITOS"}</button>}
    {(aberto || desbloquear) && <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/75 px-4 pb-4 pt-[max(6rem,env(safe-area-inset-top))] sm:items-center sm:p-4" onClick={desbloquear ? undefined : fechar}>
      <section role="dialog" aria-modal="true" aria-labelledby="titulo-acesso-pin" className="w-full max-w-sm rounded-2xl bg-slate-900 p-5 text-center text-white shadow-xl" onClick={(evento) => evento.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 id="titulo-acesso-pin" className="font-bold">{desbloquear ? `ACESSO · ${nome}` : `CADASTRAR PIN · ${nome}`}</h2>{!desbloquear && <button type="button" onClick={fechar} aria-label="Fechar" className="p-2"><X size={18} /></button>}</div>
        {etapa === "sucesso" && !desbloquear ? <div className="py-10"><p className="text-lg font-bold text-emerald-300">PIN cadastrado!</p><p className="mt-2 text-sm text-slate-300">Você pode usá-lo nos seus aparelhos.</p><button type="button" onClick={fechar} className="mt-5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold">Concluir</button></div> : <form onSubmit={enviar} className="mt-5">
          <label htmlFor="pin-paulão" className="text-sm font-semibold">{desbloquear ? "Digite seu PIN para entrar" : etapa === "criar" ? "Crie um PIN de 4 números" : "Digite o PIN novamente para confirmar"}</label>
          <input id="pin-paulão" autoFocus type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={4} value={pin} onChange={(evento) => { setPin(evento.target.value.replace(/\D/g, "").slice(0, 4)); setErro(""); }} className="mx-auto mt-4 block w-40 rounded-xl bg-black px-3 py-3 text-center text-xl tracking-[0.5em] text-white outline-none focus-visible:ring-2 focus-visible:ring-blue-400" />
          {erro && <p role="status" className="mt-2 text-xs text-amber-200">{erro}</p>}
          <div className="mt-3 flex items-center justify-center gap-3">{desbloquear ? voltar ? <button type="button" onClick={voltar} className="px-4 py-3 text-xs text-slate-300">Voltar</button> : <a href="/inicio" className="px-4 py-3 text-xs text-slate-300">Voltar</a> : <button type="button" onClick={fechar} disabled={salvando} className="min-h-10 px-4 text-xs text-slate-300">Cancelar</button>}<button type="submit" disabled={pin.length !== 4 || salvando} className="min-h-10 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white disabled:opacity-40">{salvando ? "AGUARDE..." : desbloquear ? "ENTRAR" : etapa === "criar" ? "CONTINUAR" : "CONFIRMAR"}</button></div>
        </form>}
      </section>
    </div>}
  </>;
}
