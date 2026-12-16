import { FileText } from "lucide-react";

export default function BotaoFicha({ pdfLink, compacto = false }: { pdfLink?: string; compacto?: boolean }) {
  if (!pdfLink?.trim()) return <p className={`${compacto ? "flex min-h-10 items-center justify-center rounded-xl bg-zinc-900 px-2 text-center" : "mt-2"} text-xs text-zinc-400`}>Ficha ainda não disponível.</p>;
  return <a href={pdfLink} target="_blank" rel="noopener noreferrer" className={`${compacto ? "bg-sky-400/10" : "mt-2 border border-sky-400/30 bg-sky-400/10"} flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold text-sky-100 transition hover:bg-sky-400/20`}><FileText size={15} aria-hidden="true" /> {compacto ? "FICHA" : "VISUALIZAR FICHA"}</a>;
}
