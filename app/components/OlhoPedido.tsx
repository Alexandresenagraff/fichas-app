"use client";

import { Eye, EyeOff } from "lucide-react";

export default function OlhoPedido({ aberto, onClick, controles }: { aberto: boolean; onClick: () => void; controles: string }) {
  const descricao = aberto ? "Recolher pedido" : "Visualizar pedido";
  return <button type="button" onClick={onClick} aria-expanded={aberto} aria-controls={controles} aria-label={descricao} title={descricao} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sky-200 transition hover:bg-sky-300/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300">
    {aberto ? <EyeOff size={19} /> : <Eye size={19} />}
  </button>;
}
