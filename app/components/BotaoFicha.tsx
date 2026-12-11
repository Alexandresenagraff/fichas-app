import { FileText } from "lucide-react";

export default function BotaoFicha({ pdfLink }: { pdfLink?: string }) {
  if (!pdfLink?.trim()) return <p className="mt-2 text-xs text-zinc-400">Ficha ainda não disponível.</p>;
  return <a href={pdfLink} target="_blank" rel="noopener noreferrer" className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-sky-400/10 px-3 text-xs font-bold text-sky-100 transition hover:bg-sky-400/20"><FileText size={15} aria-hidden="true" /> VISUALIZAR FICHA</a>;
}
