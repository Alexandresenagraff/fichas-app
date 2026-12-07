"use client";

import { useRef, useState, type PointerEvent } from "react";
import { LockKeyhole, X } from "lucide-react";

type Etapa = "criar" | "confirmar" | "testar" | "sucesso";
const posicao = (n: number) => ({ x: 40 + (n % 3) * 60, y: 40 + Math.floor(n / 3) * 60 });

export default function TestePadrao() {
  const [aberto, setAberto] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>("criar");
  const [primeiro, setPrimeiro] = useState<number[]>([]);
  const [padrao, setPadrao] = useState<number[]>([]);
  const [aviso, setAviso] = useState("");
  const [confirmacaoPronta, setConfirmacaoPronta] = useState(false);
  const desenho = useRef<number[]>([]);
  const arrastando = useRef(false);

  function fechar() {
    setAberto(false); setEtapa("criar"); setPrimeiro([]); setPadrao([]); setAviso(""); setConfirmacaoPronta(false);
    desenho.current = []; arrastando.current = false;
  }

  function adicionar(id: number) {
    if (desenho.current.includes(id)) return;
    const anterior = desenho.current.at(-1);
    if (anterior !== undefined) {
      const linha = Math.floor(anterior / 3) + Math.floor(id / 3);
      const coluna = anterior % 3 + id % 3;
      if (linha % 2 === 0 && coluna % 2 === 0) {
        const meio = (linha / 2) * 3 + coluna / 2;
        if (meio !== anterior && meio !== id && !desenho.current.includes(meio)) desenho.current.push(meio);
      }
    }
    desenho.current.push(id); setPadrao([...desenho.current]);
  }

  function ponto(evento: PointerEvent<SVGSVGElement>) {
    const caixa = evento.currentTarget.getBoundingClientRect();
    const x = (evento.clientX - caixa.left) * 200 / caixa.width;
    const y = (evento.clientY - caixa.top) * 200 / caixa.height;
    for (let i = 0; i < 9; i++) {
      const p = posicao(i);
      if (Math.hypot(x - p.x, y - p.y) < 22) { adicionar(i); break; }
    }
  }

  function terminar() {
    if (!arrastando.current) return;
    arrastando.current = false;
    const atual = [...desenho.current];
    desenho.current = []; setPadrao([]);
    if (atual.length < 4) { setAviso("Ligue pelo menos 4 pontos. Tente novamente."); return; }
    if (etapa === "criar") { setPrimeiro(atual); setEtapa("confirmar"); setAviso(""); return; }
    if (atual.join(",") !== primeiro.join(",")) { setAviso("O desenho não foi igual. Tente novamente."); return; }
    if (etapa === "confirmar") { setConfirmacaoPronta(true); setAviso("Padrões iguais. Toque em confirmar para continuar."); }
    else { setEtapa("sucesso"); setAviso(""); }
  }

  return <>
    <button type="button" onClick={() => setAberto(true)} className="mb-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-sky-700/50 bg-sky-950/40 px-3 text-xs font-semibold text-sky-100"><LockKeyhole size={15} /> TESTAR PADRÃO DE ACESSO</button>
    {aberto && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4" onClick={fechar}>
      <section role="dialog" aria-modal="true" aria-labelledby="titulo-teste-padrao" className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5 text-center text-white shadow-xl" onClick={(evento) => evento.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 id="titulo-teste-padrao" className="font-bold">TESTE DE ACESSO · ALEXANDRE</h2><button type="button" onClick={fechar} aria-label="Fechar teste" className="p-2"><X size={18} /></button></div>
        <p className="mt-2 text-xs text-slate-300">Teste visual: não bloqueia o acesso e não salva senha.</p>
        {etapa === "sucesso" ? <div className="py-12"><p className="text-lg font-bold text-emerald-300">Padrão correto!</p><p className="mt-2 text-sm text-slate-300">Você concluiu o teste.</p><button type="button" onClick={fechar} className="mt-5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold">Concluir</button></div> : <>
          <p className="mt-5 text-sm font-semibold">{etapa === "criar" ? "Desenhe um padrão" : etapa === "confirmar" ? "Desenhe novamente para confirmar" : "Desenhe seu padrão para testar"}</p>
          <svg viewBox="0 0 200 200" role="img" aria-label="Grade de nove pontos. Arraste ligando pelo menos quatro pontos." className="mx-auto mt-3 block w-52 max-w-full touch-none select-none" onPointerDown={(evento) => { evento.preventDefault(); desenho.current = []; setPadrao([]); setAviso(""); setConfirmacaoPronta(false); arrastando.current = true; evento.currentTarget.setPointerCapture(evento.pointerId); ponto(evento); }} onPointerMove={(evento) => { if (arrastando.current) ponto(evento); }} onPointerUp={terminar} onPointerCancel={() => { arrastando.current = false; desenho.current = []; setPadrao([]); }}>
            <polyline points={padrao.map((n) => { const p = posicao(n); return `${p.x},${p.y}`; }).join(" ")} fill="none" stroke="#60a5fa" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {Array.from({ length: 9 }, (_, i) => { const p = posicao(i); return <circle key={i} cx={p.x} cy={p.y} r={padrao.includes(i) ? 8 : 6} fill={padrao.includes(i) ? "#60a5fa" : "#e2e8f0"} />; })}
          </svg>
          <p role="status" className="min-h-8 text-xs text-amber-200">{aviso || "Ligue pelo menos 4 pontos, sem tirar o dedo."}</p>
          <div className="mt-2 flex items-center justify-center gap-3"><button type="button" onClick={fechar} className="min-h-10 px-4 text-xs text-slate-300">Cancelar</button>{etapa === "confirmar" && <button type="button" disabled={!confirmacaoPronta} onClick={() => { setConfirmacaoPronta(false); setEtapa("testar"); setAviso("Padrão confirmado! Agora experimente desbloquear."); }} className="min-h-10 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white disabled:opacity-40">CONFIRMAR</button>}</div>
        </>}
      </section>
    </div>}
  </>;
}
