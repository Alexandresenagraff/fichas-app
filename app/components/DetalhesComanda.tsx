"use client";

import { useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import type { DetalhesComanda as DadosComanda } from "../lib/helpers";
import { processarItensComanda, type ItemComandaRascunho } from "../lib/itensComanda";

export function novaComanda(): DadosComanda {
  return { modelagens: [], tecidos: [], acabamentos: [], golas: [], outroTecido: "" };
}

const grupos = [
  { chave: "modelagens", titulo: "Modelagem", opcoes: ["Padrão", "Slim", "Regata", "G. Polo", "M. longa"] },
  { chave: "tecidos", titulo: "Tecido", opcoes: ["Texturizado", "Dry fit liso", "Performance dry", "PP algodão", "Outro"] },
  { chave: "acabamentos", titulo: "Acabamento", opcoes: ["Patch", "Punho", "Forro reb.", "Selo ouro"] },
  { chave: "golas", titulo: "Gola", opcoes: ["Gola V", "Gola U", "G. Polo", "Polo (V)"] },
] as const;

export default function DetalhesComanda({ valor, onChange, linhas, onLinhasChange, mostrarValores = false, iniciarAberto = false }: { valor?: DadosComanda; onChange?: (valor: DadosComanda) => void; linhas?: ItemComandaRascunho[]; onLinhasChange?: (linhas: ItemComandaRascunho[]) => void; mostrarValores?: boolean; iniciarAberto?: boolean }) {
  const [aberto, setAberto] = useState(iniciarAberto);
  const [descricaoAberta, setDescricaoAberta] = useState(false);
  const [modelagemAberta, setModelagemAberta] = useState(false);
  const dados = valor || novaComanda();
  const editavel = Boolean(onChange);
  const possuiDados = grupos.some(({ chave }) => (dados[chave] || []).length > 0) || Boolean(dados.outroTecido?.trim()) || Boolean(dados.itens?.length);
  const resultado = processarItensComanda(linhas || []);

  function alternar(chave: typeof grupos[number]["chave"], opcao: string) {
    if (!onChange) return;
    const atuais = dados[chave] || [];
    const selecionados = atuais.includes(opcao) ? atuais.filter((item) => item !== opcao) : [...atuais, opcao];
    onChange({ ...dados, [chave]: selecionados, ...(chave === "tecidos" && opcao === "Outro" && !selecionados.includes("Outro") ? { outroTecido: "" } : {}) });
  }

  function adicionarLinha() {
    onLinhasChange?.([...(linhas || []), { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, quantidade: "", descricao: "", valorUnitario: "" }]);
    setDescricaoAberta(true);
  }

  if (!editavel) {
    return <section className="text-zinc-200">
      {!iniciarAberto && <button type="button" onClick={() => setAberto((atual) => !atual)} aria-expanded={aberto} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl bg-zinc-900 px-3 text-left text-xs font-bold text-zinc-200"><span>DETALHES DA COMANDA</span>{aberto ? <EyeOff size={17} aria-label="Recolher detalhes" /> : <Eye size={17} aria-label="Visualizar detalhes" />}</button>}
      {aberto && <div className={iniciarAberto ? "space-y-4" : "space-y-4 px-1 pt-3"}>
        {!possuiDados && <p className="text-sm text-zinc-400">Nenhum detalhe informado nesta comanda.</p>}
        {Boolean(dados.itens?.length) && <div>
          <h2 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-blue-300">Descrição dos itens</h2>
          <ul className="divide-y divide-zinc-800">{dados.itens!.map((item, indice) => <li key={indice} className="py-2 text-sm leading-snug text-zinc-100"><span className="font-bold">{String(item.quantidade).padStart(2, "0")} - </span><span className="whitespace-pre-wrap break-words">{item.descricao}</span>{mostrarValores && item.valorUnitarioCentavos != null && <span className="mt-0.5 block text-xs text-zinc-400">Unitário: {(item.valorUnitarioCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>}</li>)}</ul>
        </div>}
        <div className="border-t border-zinc-800 pt-3"><h2 className="mb-3 text-[11px] font-bold uppercase tracking-wide text-zinc-400">Modelagem, tecido e acabamento</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">{([grupos[0], grupos[2], grupos[1], grupos[3]] as const).map(({ chave, titulo }) => {
            const selecionados = (dados[chave] || []).map((opcao) => chave === "tecidos" && opcao === "Outro" && dados.outroTecido?.trim() ? `Outro: ${dados.outroTecido.trim()}` : opcao);
            if (chave === "tecidos" && dados.outroTecido?.trim() && !(dados.tecidos || []).includes("Outro")) selecionados.push(`Outro: ${dados.outroTecido.trim()}`);
            return <div key={chave} className="min-w-0"><dt className="text-[11px] font-bold uppercase text-blue-300">{titulo}</dt><dd className="mt-0.5 break-words text-sm text-zinc-200">{selecionados.length ? selecionados.join(", ") : "Não informado"}</dd></div>;
          })}</dl>
        </div>
      </div>}
    </section>;
  }

  return <div className="space-y-2">
    {editavel && <section className="@container rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-200">
      <button type="button" onClick={() => setModelagemAberta((atual) => !atual)} aria-expanded={modelagemAberta} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-sky-300/30 bg-sky-300/20 px-3 text-left text-xs font-bold text-sky-100 hover:bg-sky-300/30">
        <span>MODELAGEM, TECIDO E ACABAMENTO</span>{modelagemAberta ? <EyeOff size={17} aria-label="Recolher opções" /> : <Eye size={17} aria-label="Visualizar opções" />}
      </button>
      {modelagemAberta && <div className="border-t border-zinc-700 p-2">
        <p className="mb-2 text-xs text-zinc-400">Marque todas as opções que se aplicam ao pedido.</p>
        <div className="grid gap-y-1">
          {grupos.map(({ chave, titulo, opcoes }) => <fieldset key={chave} className="min-w-0 border-b border-zinc-700/70 pb-1 last:border-b-0 last:pb-0">
            <legend className="mb-1 text-[10px] font-bold uppercase tracking-wide text-blue-300">{titulo}</legend>
            <div className="flex flex-wrap gap-x-3">
            {opcoes.filter((opcao) => chave !== "tecidos" || opcao === "Dry fit liso" || opcao === "Outro" || (dados.tecidos || []).includes(opcao)).map((opcao) => <label key={opcao} className={`flex min-h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap ${chave === "tecidos" ? "text-xs" : "text-[10px] uppercase"}`}>
              <input type="checkbox" aria-label={opcao} checked={(dados[chave] || []).includes(opcao)} onChange={() => alternar(chave, opcao)} className="h-4 w-4 shrink-0 accent-blue-500" />
              <span className="min-w-0">{opcao === "Dry fit liso" ? "Dry Fit Liso" : opcao === "Performance dry" ? "Perfor. Dry" : opcao === "PP algodão" ? "PP alg." : chave === "acabamentos" && opcao === "Selo ouro" ? "Selo" : chave === "golas" && opcao === "G. Polo" ? "Gola Polo" : chave === "golas" && opcao === "Polo (V)" ? "Polo V" : opcao}</span>
            </label>)}
            </div>
            {chave === "tecidos" && (dados.tecidos || []).includes("Outro") && <label className="mt-1 block text-xs text-zinc-400">Qual tecido?<input type="text" value={dados.outroTecido || ""} onChange={(event) => onChange?.({ ...dados, outroTecido: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2 py-2 text-xs text-white" /></label>}
          </fieldset>)}
        </div>
      </div>}
    </section>}
    <section className="@container rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-200">
    <button type="button" onClick={() => setAberto((atual) => !atual)} aria-expanded={aberto} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-bold ${editavel ? "border border-sky-300/30 bg-sky-300/20 text-sky-100 hover:bg-sky-300/30" : ""}`}>
      <span>{editavel ? "DESCREVER COMANDA" : "DETALHES DA COMANDA"}</span>{aberto ? <EyeOff size={17} aria-label="Recolher detalhes" /> : <Eye size={17} aria-label="Visualizar detalhes" />}
    </button>
    {aberto && <div className="space-y-2 border-t border-zinc-700 p-3">
      {!editavel && !possuiDados && <p className="text-xs text-zinc-400">Nenhum detalhe informado nesta comanda.</p>}
      {editavel && onLinhasChange && <div>
        {!descricaoAberta && !(linhas || []).length ? <button type="button" onClick={adicionarLinha} className="flex min-h-10 items-center gap-1 text-xs font-bold text-blue-300"><Plus size={15} /> INSERIR DESCRIÇÃO</button> : <>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-blue-300">Descrição dos itens</p>
          <div className="space-y-2">{(linhas || []).map((linha, indice) => <div key={linha.id} className="rounded-lg border border-zinc-700 bg-black/30 p-2">
            <div className="flex items-end gap-2">
              <label className="w-16 shrink-0 text-[10px] text-zinc-400">Qtd.<input type="text" inputMode="numeric" value={linha.quantidade} onChange={(event) => onLinhasChange(linhas!.map((item) => item.id === linha.id ? { ...item, quantidade: event.target.value } : item))} className="mt-1 h-10 w-full rounded-lg border border-zinc-700 bg-black px-2 text-xs text-white" /></label>
              <label className="min-w-0 flex-1 text-[10px] text-zinc-400">Valor unitário (opcional)<input type="text" inputMode="decimal" placeholder="R$ 0,00" value={linha.valorUnitario} onChange={(event) => onLinhasChange(linhas!.map((item) => item.id === linha.id ? { ...item, valorUnitario: event.target.value } : item))} className="mt-1 h-10 w-full rounded-lg border border-zinc-700 bg-black px-2 text-xs text-white" /></label>
              <button type="button" onClick={() => onLinhasChange(linhas!.filter((item) => item.id !== linha.id))} aria-label={`Remover linha ${indice + 1}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-red-300"><Trash2 size={16} /></button>
            </div>
            <label className="mt-1 block text-[10px] text-zinc-400">Descrição<textarea rows={2} value={linha.descricao} onChange={(event) => onLinhasChange(linhas!.map((item) => item.id === linha.id ? { ...item, descricao: event.target.value } : item))} placeholder="Ex.: Blusa M masc., Ícaro nº 10" className="mt-1 block w-full resize-y rounded-lg border border-zinc-700 bg-black px-2 py-1.5 text-xs text-white" /></label>
          </div>)}</div>
          <button type="button" onClick={adicionarLinha} className="mt-1 flex min-h-10 items-center gap-1 text-xs font-bold text-blue-300"><Plus size={15} /> ADICIONAR LINHA</button>
          {(linhas || []).length > 0 && !resultado.erro && resultado.soma === null && <p className="text-xs text-zinc-400">Sem todos os valores unitários, informe o total do pedido manualmente.</p>}
          {resultado.soma !== null && <p className="text-xs text-zinc-300">Soma dos itens: <strong>{(resultado.soma / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong></p>}
        </>}
      </div>}
      {!editavel && Boolean(dados.itens?.length) && <div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-blue-300">Descrição dos itens</p>
        <ul className="space-y-1">{dados.itens!.map((item, indice) => <li key={indice} className="rounded-lg border border-sky-300/30 bg-sky-300/20 px-2 py-1.5 text-xs text-sky-100"><span className="font-bold">{String(item.quantidade).padStart(2, "0")} - </span><span className="whitespace-pre-wrap break-words">{item.descricao}</span>{mostrarValores && item.valorUnitarioCentavos != null && <span className="block text-sky-100/70">Unitário: {(item.valorUnitarioCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>}</li>)}</ul>
      </div>}
      {!editavel && <section className="rounded-lg border border-zinc-700 bg-zinc-950/50">
        <button type="button" onClick={() => setModelagemAberta((atual) => !atual)} aria-expanded={modelagemAberta} className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-xs font-bold text-zinc-200">
          <span>MODELAGEM, TECIDO E ACABAMENTO</span>{modelagemAberta ? <EyeOff size={16} aria-label="Recolher opções" /> : <Eye size={16} aria-label="Visualizar opções" />}
        </button>
        {modelagemAberta && <div className={editavel ? "border-t border-zinc-700 p-2" : "rounded-b-lg border border-sky-300/30 bg-sky-300/20 p-2"}>
          {editavel && <p className="mb-2 text-xs text-zinc-400">Marque todas as opções que se aplicam ao pedido.</p>}
          {editavel ? <div className="grid grid-cols-2 gap-x-2 gap-y-1 @lg:grid-cols-4">
            {grupos.map(({ chave, titulo, opcoes }) => <fieldset key={chave} className="min-w-0">
              <legend className="mb-1 text-[10px] font-bold uppercase tracking-wide text-blue-300">{titulo}</legend>
              {opcoes.map((opcao) => <label key={opcao} className={`flex min-h-7 items-center gap-1.5 text-xs ${editavel ? "cursor-pointer" : ""}`}>
                <input type="checkbox" aria-label={opcao} checked={(dados[chave] || []).includes(opcao)} onChange={() => alternar(chave, opcao)} disabled={!editavel} className="h-4 w-4 shrink-0 accent-blue-500" />
                <span className="min-w-0">{opcao === "Performance dry" ? "Perfor. Dry" : opcao === "PP algodão" ? "PP alg." : opcao}</span>
              </label>)}
              {chave === "tecidos" && (dados.tecidos || []).includes("Outro") && (editavel
                ? <label className="mt-1 block text-xs text-zinc-400">Qual tecido?<input type="text" value={dados.outroTecido || ""} onChange={(event) => onChange?.({ ...dados, outroTecido: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2 py-2 text-xs text-white" /></label>
                : dados.outroTecido?.trim() && <p className="mt-1 break-words text-xs text-zinc-300">{dados.outroTecido}</p>)}
            </fieldset>)}
          </div> : <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
            {([grupos[0], grupos[2], grupos[1], grupos[3]] as const).map(({ chave, titulo }) => {
              const selecionados = (dados[chave] || []).map((opcao) =>
                chave === "tecidos" && opcao === "Outro" && dados.outroTecido?.trim()
                  ? `Outro: ${dados.outroTecido.trim()}`
                  : opcao
              );
              if (chave === "tecidos" && dados.outroTecido?.trim() && !(dados.tecidos || []).includes("Outro")) {
                selecionados.push(`Outro: ${dados.outroTecido.trim()}`);
              }
              return <div key={chave} className="min-w-0">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-blue-300">{titulo}</dt>
                <dd className="mt-0.5 break-words text-xs text-zinc-200">{selecionados.length ? selecionados.join(", ") : "Não informado"}</dd>
              </div>;
            })}
          </dl>}
        </div>}
      </section>}
    </div>}
    </section>
  </div>;
}
